// 連勝每次都從紀錄重算，不另外存數字。
// 只有「題目日期」等於「解完時刻的台北日期」才算；沒有解完時刻的舊紀錄（2026-12-29 以前）不算。
import { startDay, taipeiDay } from "./logic.mjs";

export const onTime = (record, n, start) =>
  Boolean(record?.done) && record.solvedAt !== undefined && taipeiDay(record.solvedAt * 1000) === startDay(start) + n;

// record(n) 取得第 n 題的紀錄。今天還沒解時，連勝先算到昨天。
export function streak(record, today, start) {
  let run = 0, best = 0, untilYesterday = 0;
  for (let n = 0; n <= today; n++) {
    if (n === today) untilYesterday = run;
    run = onTime(record(n), n, start) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run || untilYesterday, best, open: !record(today)?.done };
}

export function streakText({ current, best, open }) {
  if (!best) return "";
  if (!current) return `最長 ${best} 天。`;
  return `連勝 ${current} 天，最長 ${best} 天。${open ? `今天解完就是第 ${current + 1} 天。` : ""}`;
}
