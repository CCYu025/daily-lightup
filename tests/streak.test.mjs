import assert from "node:assert/strict";
import { test } from "node:test";
import { startDay } from "../web/logic.mjs";
import { onTime, streak, streakText } from "../web/streak.mjs";

const START = "2026-12-25";
const at = (iso) => ({ done: 1, solvedAt: Date.parse(iso) / 1000 });
const noon = (n) => ({ done: 1, solvedAt: (startDay(START) + n) * 86400 + 4 * 3600 }); // 第 n 題當天台北中午
const run = (days, today) => streak((n) => days[n], today, START);
const solved = (...ns) => Object.fromEntries(ns.map((n) => [n, noon(n)]));

test("只有台北當天解完才算，和裝置時區無關", () => {
  const before = process.env.TZ;
  for (const zone of ["Asia/Taipei", "America/Los_Angeles", "Pacific/Kiritimati", "UTC"]) {
    process.env.TZ = zone;
    assert.ok(onTime(at("2026-12-29T00:00:00+08:00"), 4, START), zone);
    assert.ok(onTime(at("2026-12-29T23:59:59+08:00"), 4, START), zone);
    assert.ok(!onTime(at("2026-12-30T00:00:00+08:00"), 4, START), zone);
    assert.ok(!onTime(at("2026-12-30T00:00:00+08:00"), 6, START), zone);
  }
  if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
});

test("補玩、沒有解完時刻的舊紀錄、還沒解完的都不算", () => {
  assert.equal(run({ 3: noon(5), 4: noon(5), 5: noon(5) }, 5).current, 1);
  assert.deepEqual(run({ 0: { done: 1 }, 1: { done: 1 } }, 1), { current: 0, best: 0, open: false });
  assert.ok(!onTime({ solvedAt: noon(4).solvedAt }, 4, START));
  assert.ok(!onTime(undefined, 4, START));
});

test("今天未解先算到昨天；隔天還沒解就歸零；中斷後從 1 開始", () => {
  assert.deepEqual(run(solved(4, 5, 6), 7), { current: 3, best: 3, open: true });
  assert.deepEqual(run(solved(4, 5, 6), 8), { current: 0, best: 3, open: true });
  assert.deepEqual(run(solved(4, 5, 7), 7), { current: 1, best: 2, open: false });
  assert.deepEqual(run({}, 0), { current: 0, best: 0, open: true });
});

test("跨年與跨星圖換輪不會中斷", () => {
  const ns = Array.from({ length: 40 }, (_, k) => k + 4);
  assert.deepEqual(run(solved(...ns), 43), { current: 40, best: 40, open: false });
});

test("顯示文字", () => {
  assert.equal(streakText({ current: 0, best: 0, open: true }), "");
  assert.equal(streakText({ current: 0, best: 3, open: true }), "最長 3 天。");
  assert.equal(streakText({ current: 3, best: 5, open: true }), "連勝 3 天，最長 5 天。今天解完就是第 4 天。");
  assert.equal(streakText({ current: 1, best: 5, open: false }), "連勝 1 天，最長 5 天。");
});
