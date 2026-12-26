import { SIZE, EMPTY, parse, judge, encode, decode, dayNumber, dateOf } from "./logic.mjs";
import { startTutorial } from "./tutorial.mjs";
import { cycle, makeCells, paint } from "./view.mjs";

const $ = (id) => document.getElementById(id);
const KEY = "daily-lightup:v1";
const STAR_COLS = 6;

// 進度以「第幾天」為 key，題庫循環到第二輪時不會和第一輪混在一起。
let memory = { marks: {}, done: {}, taught: false };
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    memory = { marks: { ...data?.marks }, done: { ...data?.done }, taught: Boolean(data?.taught) };
  } catch { /* 壞掉的進度或被禁用的儲存：用空白進度繼續 */ }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(memory)); }
  catch { $("note").hidden = false; }
}

let bank, today, day, board, marks, history, buttons;
const puzzleOf = (n) => bank.puzzles[n % bank.puzzles.length];
const LEVEL = { easy: "簡單", medium: "普通", hard: "困難" };

function open(n) {
  day = n;
  board = parse(puzzleOf(n).rows);
  marks = decode(memory.marks[n], board);
  history = [];
  const d = dateOf(n, bank.start);
  $("day").textContent = `${d.getUTCMonth() + 1}/${d.getUTCDate()} · 第 ${n + 1} 題 · ${LEVEL[puzzleOf(n).level]}`;
  $("today").hidden = n === today;
  buttons = makeCells($("board"), board, tap);
  draw();
  drawSky();
}

function set(next) {
  marks = next;
  memory.marks[day] = encode(marks);
  if (judge(board, marks).solved && !memory.done[day]) { memory.done[day] = 1; drawSky(); }
  save();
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
  $("undo").disabled = history.length === 0;
  $("clear").disabled = marks.every((m) => m === EMPTY);
}

// 每顆星的固定偏移，讓 6 欄格線看起來像散落的星座。
const jitter = (k) => [((k * 37) % 17) - 8, ((k * 53) % 19) - 9];

function drawSky() {
  const size = bank.puzzles.length, first = Math.floor(today / size) * size;
  const viewingFirst = Math.floor(day / size) * size;
  const base = viewingFirst === first ? first : viewingFirst;
  const stars = [], done = [];
  for (let k = 0; k < size; k++) {
    const n = base + k, el = document.createElement("button"), [dx, dy] = jitter(k);
    done.push(Boolean(memory.done[n]));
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

function teach() {
  startTutorial($("tutorial"), () => { memory.taught = true; save(); });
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
  if (document.hidden || !bank) return;
  const now = dayNumber(Date.now(), bank.start);
  if (now === today) return;
  const wasToday = day === today;
  today = now;
  open(wasToday ? today : Math.min(day, today));
}
document.addEventListener("visibilitychange", checkDay);
setInterval(checkDay, 30000);
addEventListener("resize", () => bank && drawSky());

try {
  const res = await fetch("puzzles.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(res.status);
  bank = await res.json();
  load();
  today = dayNumber(Date.now(), bank.start);
  open(today);
  // 已經玩過的人不打擾，想看可以從「怎麼玩」重看
  if (!memory.taught && Object.keys(memory.marks).length === 0) teach();
} catch (err) {
  console.error(err);
  $("status").textContent = "題目載入失敗，請重新整理頁面。";
}
