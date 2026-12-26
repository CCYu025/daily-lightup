import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CYCLE, cycleOf, dayNumber, taipeiDay } from "../web/logic.mjs";
import { VERSION, load, migrate, puzzleId, save } from "../web/store.mjs";

const START = "2026-12-25";
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const v1 = read("fixtures/save-v1.json"); // 2026-12-26 上線版本實際寫出的格式
const fake = (init = {}) => {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};

test("v1 存檔轉換後進度全部保留，重複轉換結果不變", () => {
  const once = migrate(v1, START);
  assert.equal(once.v, VERSION);
  assert.equal(once.taught, true);
  assert.deepEqual(once.days, {
    "lightup:2026-12-25": { marks: v1.marks[0], done: 1 },
    "lightup:2026-12-26": { marks: v1.marks[1] },
  });
  assert.deepEqual(migrate(once, START), once);
});

test("讀檔：從 v1 轉換、存回後以新格式為準，v1 原檔不動", () => {
  const raw = JSON.stringify(v1), s = fake({ "daily-lightup:v1": raw });
  const memory = load(s, START);
  memory.days["lightup:2026-12-27"] = { done: 1 };
  save(s, memory);
  assert.deepEqual(load(s, START), memory);
  assert.equal(s.data["daily-lightup:v1"], raw);
});

test("壞掉的存檔不會丟錯；新檔壞掉時退回 v1", () => {
  for (const bad of ["", "{", "null", "[]", "5", '{"days":[]}', '{"days":{"x":1,"lightup:2026-12-25":null}}']) {
    assert.deepEqual(load(fake({ "daily-lightup": bad }), START).days, {}, bad);
  }
  const s = fake({ "daily-lightup": "{", "daily-lightup:v1": JSON.stringify(v1) });
  assert.equal(Object.keys(load(s, START).days).length, 2);
  assert.deepEqual(migrate({ marks: { 0: "9x", "-1": "0", abc: "1" }, done: 3 }, START).days, {});
});

test("第 30 題在第 1 輪，第 31 題換到第 2 輪", () => {
  assert.equal(CYCLE, 30);
  assert.deepEqual([0, 29, 30, 59, 60].map(cycleOf), [0, 0, 1, 1, 2]);
  assert.equal(puzzleId(29, START), "lightup:2027-01-23");
  assert.equal(puzzleId(30, START), "lightup:2027-01-24");
});

test("日期序號和台北日曆一致，涵蓋午夜前後與跨年", () => {
  const cal = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", dateStyle: "short" });
  for (let d = 0; d < 800; d++) {
    const midnight = Date.parse(`${START}T00:00:00+08:00`) + d * 86400000;
    for (const ms of [midnight - 1, midnight, midnight + 43200000]) {
      assert.equal(new Date(taipeiDay(ms) * 86400000).toISOString().slice(0, 10), cal.format(ms));
    }
    assert.equal(dayNumber(midnight, START), d);
  }
});

test("已公開的前 30 題與起始日凍結，擴充題庫不得改動", () => {
  const bank = read("../web/puzzles.json");
  const rows = bank.puzzles.slice(0, 30).map((p) => p.rows);
  assert.equal(bank.start, START);
  assert.equal(createHash("sha256").update(JSON.stringify(rows)).digest("hex"), "bfc344e14488559c17efb7d2518ad99e7570507e97f0091375a18cda9e2f7bea");
});
