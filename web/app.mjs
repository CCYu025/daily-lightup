import { CYCLE, SIZE, EMPTY, cycleOf, parse, judge, encode, decode, dayNumber, dateOf } from "./logic.mjs";
import { RATINGS, issueUrl } from "./feedback.mjs";
import { KEY, OLD_KEY, createSaver, load, merge, migrate, puzzleId, setDay, setTime } from "./store.mjs";
import { formatTime, share, shareText } from "./share.mjs";
import { createTimer } from "./timer.mjs";
import { onTime, streak, streakText } from "./streak.mjs";
import { startTutorial } from "./tutorial.mjs";
import { cycle, hint, makeCells, paint } from "./view.mjs";

const $ = (id) => document.getElementById(id);
const STAR_COLS = 6;

let memory, saver, stopped = false;

// 先改畫面用的 memory，再把同一個改動寫進存檔。有 Web Locks 就上鎖，
// 避免兩個分頁同時「讀 → 寫」互相蓋掉；沒有就直接寫。
function save(key, change) {
  change(memory);
  saver.add(key, change);
  flush();
}
function flush(now = false) {
  const write = () => {
    if (stopped) return;
    try {
      if (!saver.flush()) stop();
      $("note").hidden = true;
    } catch { $("note").hidden = false; }
  };
  if (navigator.locks && !now) navigator.locks.request(KEY, write).catch(write);
  else write();
}

// 存檔是更新版的頁面寫的：這一頁看不懂，繼續玩只會白玩，所以停用。
function stop() {
  stopped = true;
  if ($("tutorial").open) $("tutorial").close();
  document.querySelectorAll("main button").forEach((el) => { el.disabled = true; });
  $("finish").hidden = true;
  $("status").classList.remove("won");
  $("status").textContent = "你的進度是由較新的版本儲存的，請重新整理頁面再繼續。";
}

// 其他分頁改了存檔：完成紀錄合併進來，盤面跟著最新的存檔走。
function sync() {
  if (!bank || !memory || stopped) return;
  let saved;
  try { saved = load(localStorage, bank.start); } catch { return; }
  if (!saved) return stop();
  memory = saver.pending ? merge(memory, saved) : merge(saved, memory); // 還有沒存到的改動，就以這一頁為準
  const latest = decode(record(day).marks, board);
  if (encode(latest) !== encode(marks)) { marks = latest; history = []; draw(); }
  drawSky();
}
const record = (n) => memory.days[puzzleId(n, bank.start)] ?? {};

let bank, today, day, board, marks, history, buttons, cycleShown, timer;
const puzzleOf = (n) => bank.puzzles[n % bank.puzzles.length];
const LEVEL = { easy: "簡單", medium: "普通", hard: "困難" };

// 停止計時並存下秒數：最後一次點格之後的思考時間才不會不見。
// 離開頁面時等不到鎖，所以 now 會直接寫。
function pauseTimer(now) {
  if (!timer || stopped) return;
  timer.pause();
  const id = puzzleId(day, bank.start), { seconds } = timer;
  if (seconds !== undefined && !record(day).done && record(day).time !== seconds) {
    setTime(memory, id, seconds);
    saver.add(`time:${id}`, (m) => setTime(m, id, seconds));
    flush(now);
  }
}

const shortDate = (d) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;

function open(n) {
  pauseTimer(false);
  day = n;
  board = parse(puzzleOf(n).rows);
  marks = decode(record(n).marks, board);
  history = [];
  const { time, marks: played } = record(n);
  timer = createTimer(time, played !== undefined && time === undefined, () => performance.now());
  cycleShown = cycleOf(n);
  const d = dateOf(n, bank.start);
  $("day").textContent = `${shortDate(d)} · 第 ${n + 1} 題 · ${LEVEL[puzzleOf(n).level]}`;
  $("today").hidden = n === today;
  buttons = makeCells($("board"), board, tap);
  $("ratings").replaceChildren(...RATINGS.map((rating) => {
    const a = document.createElement("a");
    a.href = issueUrl(d.toISOString().slice(0, 10), n + 1, rating);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = rating;
    return a;
  }));
  draw();
  drawSky();
}

function set(next) {
  if (stopped) return;
  marks = next;
  const before = record(day), id = puzzleId(day, bank.start), text = encode(marks), { solved } = judge(board, marks);
  // 待存佇列同一題只留最後一次，所以每次都帶上完整成績
  if (!before.done) timer.tap();
  const time = before.done ? before.time : timer.seconds === undefined ? undefined : Math.max(timer.seconds, before.time ?? 0);
  const solvedAt = before.done ? before.solvedAt : solved ? Math.floor(Date.now() / 1000) : undefined;
  const times = { ...(time !== undefined && { time }), ...(solvedAt !== undefined && { solvedAt }) };
  save(id, (m) => setDay(m, id, text, solved || before.done, times));
  if (stopped) return;
  if (solved && !before.done) { cycleShown = cycleOf(day); drawSky(); }
  draw();
}

function tap(i) {
  history.push(marks);
  set(cycle(marks, i));
}

function draw() {
  const state = judge(board, marks);
  paint(buttons, board, marks, state);
  $("board").classList.toggle("won-board", state.solved);
  $("status").classList.toggle("won", state.solved);
  $("status").textContent = state.solved ? (day === today ? "全部點亮了。明天見。" : "全部點亮了，星星已補上。")
    : hint(state);
  const { time } = record(day);
  $("finish").hidden = !state.solved;
  $("time").textContent = time === undefined ? "" : `${formatTime(time)}點亮`;
  $("shared").textContent = "";
  $("copy").hidden = true;
  $("undo").disabled = history.length === 0;
  $("clear").disabled = marks.every((m) => m === EMPTY);
}

// 每顆星的固定偏移，讓 6 欄格線看起來像散落的星座。
const jitter = (k) => [((k * 37) % 17) - 8, ((k * 53) % 19) - 9];

function drawSky() {
  const size = CYCLE, base = cycleShown * CYCLE;
  const stars = [], done = [];
  for (let k = 0; k < size; k++) {
    const n = base + k, el = document.createElement("button"), [dx, dy] = jitter(k);
    done.push(Boolean(record(n).done));
    el.type = "button";
    el.className = ["star", done[k] && "done", n === day && "now"].filter(Boolean).join(" ");
    el.disabled = n > today;
    el.style.setProperty("--dx", `${dx}px`);
    el.style.setProperty("--dy", `${dy}px`);
    el.innerHTML = `<b><i></i><span>${n + 1}</span></b>`;
    el.setAttribute("aria-label", `第 ${n + 1} 題，${n > today ? "還沒開放" : done[k] ? "已點亮" : "未完成"}`);
    if (n === day) el.setAttribute("aria-current", "true");
    el.addEventListener("click", () => { open(n); scrollTo({ top: 0 }); });
    stars.push(el);
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  $("sky").replaceChildren(svg, ...stars);
  $("cycle").textContent = `第 ${cycleShown + 1} 輪`;
  $("sky-nav").hidden = cycleOf(today) === 0;
  $("older").disabled = cycleShown === 0;
  $("newer").disabled = cycleShown >= cycleOf(today);
  $("count").textContent = `點亮 ${done.filter(Boolean).length} / ${size}。同一排相鄰的星都點亮，就會連起來。`;
  $("streak").textContent = streakText(streak(record, today, bank.start));
  // 用實際位置連線，視窗寬度改變時重畫就好
  const at = (k) => {
    const [dx, dy] = jitter(k), el = stars[k];
    return [el.offsetLeft + el.offsetWidth / 2 + dx, el.offsetTop + el.offsetHeight / 2 + dy];
  };
  for (let k = 1; k < size; k++) {
    if (!done[k] || !done[k - 1] || k % STAR_COLS === 0) continue;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const [x1, y1] = at(k - 1), [x2, y2] = at(k);
    Object.entries({ x1, y1, x2, y2 }).forEach(([a, v]) => line.setAttribute(a, v));
    svg.append(line);
  }
}

$("undo").addEventListener("click", () => set(history.pop()));
$("clear").addEventListener("click", () => {
  history.push(marks);
  set(marks.map(() => EMPTY));
  if (!stopped) $("status").textContent = "已清空。按「復原」可以救回來。";
});
$("share").addEventListener("click", async () => {
  const d = dateOf(day, bank.start);
  // 連勝只放在今天、當天解完的成績；分享舊題時，現在的連勝和那天無關
  const fresh = day === dayNumber(Date.now(), bank.start) && onTime(record(day), day, bank.start);
  const text = shareText({ date: shortDate(d), number: day + 1, level: LEVEL[puzzleOf(day).level], time: record(day).time,
    streak: fresh ? streak(record, day, bank.start).current : 0 });
  const result = await share(text, navigator, matchMedia("(pointer: coarse)").matches);
  $("shared").textContent = { copied: "已複製，可以貼給朋友。", manual: "這個瀏覽器不能自動複製，請自己複製下面的文字。" }[result] ?? "";
  $("copy").hidden = result !== "manual";
  if (result === "manual") { $("copy").value = text; $("copy").select(); }
});
$("today").addEventListener("click", () => open(today));
$("older").addEventListener("click", () => { cycleShown--; drawSky(); });
$("newer").addEventListener("click", () => { cycleShown++; drawSky(); });

function teach() {
  startTutorial($("tutorial"), () => save("taught", (m) => { m.taught = true; }));
}
$("teach").addEventListener("click", teach);

$("board").addEventListener("keydown", (e) => {
  const step = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!step || e.target.dataset.i === undefined) return;
  e.preventDefault();
  const from = Number(e.target.dataset.i);
  for (let i = from + step; i >= 0 && i < SIZE * SIZE; i += step) {
    if (Math.abs(step) === 1 && Math.floor(i / SIZE) !== Math.floor(from / SIZE)) return;
    if (board.cells[i] === ".") return buttons[i].focus();
  }
});

// 過了台北午夜就換題：正在看「今天」才換成新的一題，補玩舊題時不打斷。
// 時鐘被往回調時，不停留在還沒開放的題目。
function checkDay() {
  if (document.hidden || !bank || stopped) return;
  const now = dayNumber(Date.now(), bank.start);
  if (now === today) return;
  const wasToday = day === today;
  today = now;
  open(wasToday ? today : Math.min(day, today));
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return pauseTimer(true);
  sync();
  if (saver?.pending) flush();
  timer?.resume();
  checkDay();
});
addEventListener("pagehide", () => pauseTimer(true));
addEventListener("pageshow", () => { if (!document.hidden) timer?.resume(); });
addEventListener("storage", (e) => { if (e.key === KEY || e.key === OLD_KEY) sync(); });
setInterval(checkDay, 30000);
addEventListener("resize", () => bank && !stopped && drawSky());

try {
  const res = await fetch(new URL("puzzles.json", import.meta.url), { cache: "no-cache" });
  if (!res.ok) throw new Error(res.status);
  bank = await res.json();
  saver = createSaver(() => localStorage, bank.start);
  // 連讀取 localStorage 都會丟錯的環境（例如封鎖儲存）：用空白進度玩
  try { memory = load(localStorage, bank.start); } catch { memory = migrate(null, bank.start); }
  today = dayNumber(Date.now(), bank.start);
  if (!memory) stop();
  else open(today);
  // 已經玩過的人不打擾，想看可以從「怎麼玩」重看
  if (memory && !memory.taught && Object.keys(memory.days).length === 0) teach();
} catch (err) {
  console.error(err);
  $("status").textContent = "題目載入失敗，請重新整理頁面。";
}
