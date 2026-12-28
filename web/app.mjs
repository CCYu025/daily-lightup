import { CYCLE, SIZE, EMPTY, cycleOf, parse, judge, encode, decode, dayNumber, dateOf } from "./logic.mjs";
import { RATINGS, issueUrl } from "./feedback.mjs";
import { KEY, OLD_KEY, createSaver, load, merge, migrate, puzzleId, setDay } from "./store.mjs";
import { startTutorial } from "./tutorial.mjs";
import { cycle, makeCells, paint } from "./view.mjs";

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
function flush() {
  const write = () => {
    if (stopped) return;
    try {
      if (!saver.flush()) stop();
      $("note").hidden = true;
    } catch { $("note").hidden = false; }
  };
  if (navigator.locks) navigator.locks.request(KEY, write).catch(write);
  else write();
}

// 存檔是更新版的頁面寫的：這一頁看不懂，繼續玩只會白玩，所以停用。
function stop() {
  stopped = true;
  if ($("tutorial").open) $("tutorial").close();
  document.querySelectorAll("main button").forEach((el) => { el.disabled = true; });
  $("rate").hidden = true;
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

let bank, today, day, board, marks, history, buttons, cycleShown;
const puzzleOf = (n) => bank.puzzles[n % bank.puzzles.length];
const LEVEL = { easy: "簡單", medium: "普通", hard: "困難" };

function open(n) {
  day = n;
  board = parse(puzzleOf(n).rows);
  marks = decode(record(n).marks, board);
  history = [];
  cycleShown = cycleOf(n);
  const d = dateOf(n, bank.start);
  $("day").textContent = `${d.getUTCMonth() + 1}/${d.getUTCDate()} · 第 ${n + 1} 題 · ${LEVEL[puzzleOf(n).level]}`;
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
  save(id, (m) => setDay(m, id, text, solved || before.done));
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
  const clues = [...state.clue.values()];
  const wrong = clues.filter((s) => s !== "met").length, over = clues.filter((s) => s === "over").length;
  $("board").classList.toggle("won-board", state.solved);
  $("status").classList.toggle("won", state.solved);
  $("status").textContent = state.solved ? (day === today ? "全部點亮了。明天見。" : "全部點亮了，星星已補上。")
    : state.clash.size ? "有燈泡互相照到了。"
    : over ? `有 ${over} 個數字旁邊的燈泡太多了。`
    : state.dark ? `還有 ${state.dark} 格沒照亮。`
    : `都照亮了，但還有 ${wrong} 個數字不對。`;
  $("rate").hidden = !state.solved;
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
$("clear").addEventListener("click", () => { history.push(marks); set(marks.map(() => EMPTY)); });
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
document.addEventListener("visibilitychange", () => { if (!document.hidden) { sync(); if (saver?.pending) flush(); checkDay(); } });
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
