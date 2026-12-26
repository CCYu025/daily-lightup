// 進度存檔。以「謎題:日期」為 key，例如 lightup:2026-12-25，
// 所以題庫變長、星圖換輪或以後加入別種謎題，都不會動到舊紀錄。
import { dateOf } from "./logic.mjs";

export const VERSION = 2;
const KEY = "daily-lightup", OLD_KEY = "daily-lightup:v1";
const isObject = (x) => typeof x === "object" && x !== null && !Array.isArray(x);

export const puzzleId = (n, start) => `lightup:${dateOf(n, start).toISOString().slice(0, 10)}`;

// 把任何版本的存檔轉成目前格式。看不懂的欄位和紀錄直接略過；重複執行結果不變。
export function migrate(data, start) {
  const out = { v: VERSION, taught: false, days: {} };
  if (!isObject(data)) return out;
  out.taught = data.taught === true;
  const put = (id, marks, done) => {
    const entry = {};
    if (typeof marks === "string" && /^[012]+$/.test(marks)) entry.marks = marks;
    if (done) entry.done = 1;
    if (entry.marks || entry.done) out.days[id] = entry;
  };
  if (isObject(data.days)) {
    for (const [id, d] of Object.entries(data.days)) {
      if (/^[a-z]+:\d{4}-\d{2}-\d{2}$/.test(id) && isObject(d)) put(id, d.marks, d.done);
    }
    return out;
  }
  // v1：marks 與 done 各自以第幾天（從 0 起算）為 key
  const marks = isObject(data.marks) ? data.marks : {}, done = isObject(data.done) ? data.done : {};
  for (const n of new Set([...Object.keys(marks), ...Object.keys(done)])) {
    if (/^\d{1,5}$/.test(n)) put(puzzleId(Number(n), start), marks[n], done[n]);
  }
  return out;
}

const read = (storage, key) => {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
};

// 新格式優先；沒有或壞掉時才從 v1 轉換。v1 原檔留著不動，萬一要退版還在。
export function load(storage, start) {
  const now = read(storage, KEY);
  return migrate(isObject(now) ? now : read(storage, OLD_KEY), start);
}
export const save = (storage, memory) => storage.setItem(KEY, JSON.stringify(memory));
