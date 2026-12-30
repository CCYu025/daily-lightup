import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime, share, shareText } from "../web/share.mjs";
import { LIMIT, createTimer } from "../web/timer.mjs";

const at = () => { const c = { now: 1000, tick: (s) => { c.now += s * 1000; } }; return c; };

test("計時從第一次點格開始，包含點格之間的思考時間", () => {
  const c = at(), t = createTimer(undefined, false, () => c.now);
  c.tick(60);
  assert.equal(t.seconds, undefined);
  t.tap(); assert.equal(t.seconds, 0);
  c.tick(30); t.tap(); c.tick(12); t.tap();
  assert.equal(t.seconds, 42);
});

test("背景暫停；兩次點格之間最多算 5 分鐘，中途切走也共用同一個上限", () => {
  const c = at(), t = createTimer(undefined, false, () => c.now);
  t.tap(); c.tick(10); t.pause(); c.tick(999); t.pause(); t.resume(); c.tick(5); t.tap();
  assert.equal(t.seconds, 15);
  c.tick(4000); t.tap();
  assert.equal(t.seconds, 15 + LIMIT / 1000);
  c.tick(200); t.pause(); t.resume(); c.tick(200); t.tap();
  assert.equal(t.seconds, 15 + 2 * LIMIT / 1000);
});

test("重新載入接著累計，關閉期間不算；沒點過就切走再回來也不會開始計時", () => {
  const c = at(), t = createTimer(undefined, false, () => c.now);
  t.tap(); c.tick(20); t.pause();
  c.tick(600);
  const again = createTimer(t.seconds, false, () => c.now);
  assert.equal(again.seconds, 20);
  c.tick(7); again.tap();
  assert.equal(again.seconds, 27);

  const idle = createTimer(undefined, false, () => c.now);
  idle.pause(); idle.resume(); c.tick(50);
  assert.equal(idle.seconds, undefined);
});

test("以前玩過但沒有時間紀錄的題目不計時", () => {
  const c = at(), t = createTimer(undefined, true, () => c.now);
  t.tap(); c.tick(5); t.tap();
  assert.equal(t.seconds, undefined);
});

test("時間格式與分享文字", () => {
  assert.deepEqual([0, 42, 60, 222, 3600, 3785].map(formatTime),
    ["0 秒", "42 秒", "1 分 0 秒", "3 分 42 秒", "1 小時 0 分 0 秒", "1 小時 3 分 5 秒"]);
  const day = { date: "12/29", number: 5, level: "普通" };
  assert.equal(shareText({ ...day, time: 222 }), "今晚點燈 12/29 第 5 題（普通）\n💡 3 分 42 秒點亮\nhttps://ccyu025.github.io/daily-lightup/");
  assert.equal(shareText({ ...day, streak: 3 }).split("\n")[2], "連勝 3 天");
  assert.equal(shareText({ ...day, streak: 1 }).split("\n").length, 3);
  assert.equal(shareText(day).split("\n")[1], "💡 點亮了");
});

test("分享：手機開選單、取消不報錯、失敗改複製、再不行就手動", async () => {
  const fail = (name) => async () => { throw Object.assign(new Error(name), { name }); };
  const copied = [], clipboard = { writeText: async (t) => { copied.push(t); } };
  assert.equal(await share("x", { share: async () => {}, clipboard }, true), "shared");
  assert.equal(await share("x", { share: fail("AbortError"), clipboard }, true), "cancelled");
  assert.deepEqual(copied, []);
  assert.equal(await share("x", { share: fail("NotAllowedError"), clipboard }, true), "copied");
  assert.equal(await share("x", { share: async () => {}, clipboard }, false), "copied");
  assert.deepEqual(copied, ["x", "x"]);
  assert.equal(await share("x", { clipboard: { writeText: fail("NotAllowedError") } }, false), "manual");
  assert.equal(await share("x", {}, true), "manual");
});
