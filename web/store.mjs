// 進度存檔。以「謎題:日期」為 key，例如 lightup:2026-12-25，
// 所以題庫變長、星圖換輪或以後加入別種謎題，都不會動到舊紀錄。
import { SIZE, dateOf } from "./logic.mjs";

export const VERSION = 2;
export const KEY = "daily-lightup", OLD_KEY = "daily-lightup:v1", BACKUP_KEY = "daily-lightup:backup";
const CELLS = { lightup: SIZE * SIZE }; // 每種謎題的盤面格數，用來檢查標記長度
const isObject = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
const isDone = (x) => x === true || x === 1;

export const puzzleId = (n, start) => `lightup:${dateOf(n, start).toISOString().slice(0, 10)}`;

function validId(id) {
  const [, date] = /^[a-z]+:(\d{4}-\d{2}-\d{2})$/.exec(id) ?? [];
  const time = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date); // 擋掉 2 月 30 日
}
function validMarks(id, marks) {
  const cells = CELLS[id.split(":")[0]];
  return typeof marks === "string" && /^[012]+$/.test(marks) && (!cells || marks.length === cells);
}

// 把任何版本的存檔轉成目前格式。看不懂的欄位和紀錄直接略過；重複執行結果不變。
export function migrate(data, start) {
  const out = { v: VERSION, taught: false, days: {} };
  if (!isObject(data)) return out;
  out.taught = data.taught === true;
  const put = (id, marks, done) => {
    const entry = {};
    if (validMarks(id, marks)) entry.marks = marks; // 清空後的全 0 也要留著，否則 v1 的舊標記會復活
    if (isDone(done)) entry.done = 1;
    if (entry.marks || entry.done) out.days[id] = entry;
  };
  if (isObject(data.days)) {
    for (const [id, d] of Object.entries(data.days)) if (validId(id) && isObject(d)) put(id, d.marks, d.done);
    return out;
  }
  // v1：marks 與 done 各自以第幾天（從 0 起算）為 key
  const marks = isObject(data.marks) ? data.marks : {}, done = isObject(data.done) ? data.done : {};
  for (const n of new Set([...Object.keys(marks), ...Object.keys(done)])) {
    if (/^\d{1,5}$/.test(n)) put(puzzleId(Number(n), start), marks[n], done[n]);
  }
  return out;
}

// 日期取聯集。盤面以 first 為準，它沒有盤面時才用 second；完成紀錄只增不減。
export function merge(first, second) {
  const days = { ...second.days };
  for (const [id, a] of Object.entries(first.days)) {
    const b = second.days[id] ?? {}, marks = a.marks ?? b.marks;
    days[id] = { ...(marks && { marks }), ...((a.done || b.done) && { done: 1 }) };
  }
  return { v: VERSION, taught: first.taught || second.taught, days };
}

const parseJson = (raw) => {
  try { return JSON.parse(raw); } catch { return null; }
};
const isNewer = (data) => isObject(data) && Number(data.v) > VERSION;

// 轉換時有沒有丟掉任何紀錄
function intact(data, out) {
  return isObject(data) && isObject(data.days) && Object.entries(data.days).every(([id, d]) =>
    isObject(d) && out.days[id] && d.marks === out.days[id].marks && (d.done === undefined || isDone(d.done)));
}

// 新格式優先，v1 只補缺的部分：玩家可能在升級後又載到快取裡的舊版頁面。v1 原檔永遠不動。
// 存檔由更新版的程式寫成時回傳 null，呼叫端要停用遊玩，不能覆寫。
export function load(storage, start) {
  const now = parseJson(storage.getItem(KEY));
  if (isNewer(now)) return null;
  return merge(migrate(now, start), migrate(parseJson(storage.getItem(OLD_KEY)), start));
}

// 重讀 → 只改 change 動到的部分 → 寫回，其他分頁剛存的日期才不會被蓋掉。
// 回傳 false 表示存檔版本較新，沒有寫入。寫不進去會丟錯。
export function update(storage, start, change) {
  const memory = load(storage, start);
  if (!memory) return false;
  change(memory);
  const raw = storage.getItem(KEY), data = parseJson(raw);
  // 要覆寫的資料有看不懂的部分：先備份，備份失敗就不覆寫
  if (raw !== null && !intact(data, migrate(data, start))) storage.setItem(BACKUP_KEY, raw);
  storage.setItem(KEY, JSON.stringify(memory));
  return true;
}

export function setDay(memory, id, marks, solved) {
  const done = solved || memory.days[id]?.done; // 點亮過就留著，之後清空盤面也不會熄滅
  memory.days[id] = { marks, ...(done && { done: 1 }) };
}
