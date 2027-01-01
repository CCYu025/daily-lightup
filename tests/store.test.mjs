import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CYCLE, cycleOf, dayNumber, taipeiDay } from "../web/logic.mjs";
import { RATINGS, issueUrl } from "../web/feedback.mjs";
import { BACKUP_KEY, KEY, LAST_BACKUP_KEY, OLD_KEY, VERSION, createSaver, load, migrate, puzzleId, setDay, setTime, update } from "../web/store.mjs";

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
  assert.ok(update(s, START, (m) => { m.days["lightup:2026-12-27"] = { done: 1 }; }));
  assert.equal(Object.keys(JSON.parse(s.data[KEY]).days).length, 3);
  assert.deepEqual(load(s, START), JSON.parse(s.data[KEY]));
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
  assert.equal(bank.puzzles.length, 180);
  const rows = bank.puzzles.slice(0, 30).map((p) => p.rows);
  assert.equal(bank.start, START);
  assert.equal(createHash("sha256").update(JSON.stringify(rows)).digest("hex"), "bfc344e14488559c17efb7d2518ad99e7570507e97f0091375a18cda9e2f7bea");
});

const D = (n) => `lightup:2026-12-${n}`, ZERO = "0".repeat(49), ONE = "1" + "0".repeat(48), TWO = "2" + "0".repeat(48);
const v2 = (days, more = {}) => JSON.stringify({ v: 2, taught: false, days, ...more });

test("升級後又玩到舊版頁面：新完成的題目補進來，盤面以 v2 為準", () => {
  const s = fake({ [KEY]: v2({ [D(25)]: { marks: TWO } }), [OLD_KEY]: JSON.stringify({ marks: { 0: ONE, 2: ONE }, done: { 0: 1, 2: 1 }, taught: true }) });
  const memory = load(s, START);
  assert.deepEqual(memory.days, { [D(25)]: { marks: TWO, done: 1 }, [D(27)]: { marks: ONE, done: 1 } });
  assert.equal(memory.taught, true);
});

test("在 v2 清空盤面後重新載入，v1 的舊標記不會復活，完成紀錄保留", () => {
  const s = fake({ [OLD_KEY]: JSON.stringify(v1) });
  update(s, START, (m) => setDay(m, D(25), ZERO, false));
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(load(s, START).days[D(25)], { marks: ZERO, done: 1 });
    update(s, START, () => {});
  }
});

test("較新版本的存檔：不讀、不覆寫", () => {
  const raw = v2({ [D(25)]: { marks: ONE, stars: 3 } }, { v: VERSION + 1, extra: 1 }), s = fake({ [KEY]: raw });
  assert.equal(load(s, START), null);
  assert.equal(update(s, START, () => assert.fail("不該執行")), false);
  assert.deepEqual(s.data, { [KEY]: raw });
});

test("done 只認 true 與 1", () => {
  for (const done of [true, 1]) assert.deepEqual(migrate({ days: { [D(25)]: { done } } }, START).days, { [D(25)]: { done: 1 } });
  for (const done of ["0", "false", "1", 0, 2, {}, [], null, false]) {
    assert.deepEqual(migrate({ days: { [D(25)]: { done } } }, START).days, {}, JSON.stringify(done));
    assert.deepEqual(migrate({ done: { 0: done } }, START).days, {}, JSON.stringify(done));
  }
});

test("不合法的標記與日期會略過，不會蓋掉 v1 的有效盤面", () => {
  for (const marks of ["1", ONE + "0", "3" + ONE.slice(1), "", 5, null]) {
    const s = fake({ [KEY]: v2({ [D(25)]: { marks, done: 1 } }), [OLD_KEY]: JSON.stringify({ marks: { 0: ONE } }) });
    assert.deepEqual(load(s, START).days[D(25)], { marks: ONE, done: 1 }, String(marks));
  }
  for (const id of ["lightup:2026-13-01", "lightup:2026-02-30", "lightup:x", "2026-12-25"]) {
    assert.deepEqual(migrate({ days: { [id]: { done: 1 } } }, START).days, {}, id);
  }
});

test("損壞的存檔覆寫前先備份；正常存檔不備份；備份失敗就不覆寫", () => {
  for (const bad of ["{broken", "[]", '{"v":2,"days":[]}', v2({ [D(25)]: { marks: "1" }, [D(26)]: { done: 1 } }), v2({ [D(25)]: { done: "false" } })]) {
    const s = fake({ [KEY]: bad });
    update(s, START, (m) => setDay(m, D(27), ONE, false));
    assert.equal(s.data[BACKUP_KEY], bad);
    assert.equal(load(s, START).days[D(27)].marks, ONE);
  }
  const good = fake({ [KEY]: v2({ [D(25)]: { done: 1, marks: ONE } }) });
  update(good, START, (m) => setDay(m, D(26), ONE, true));
  assert.equal(good.data[BACKUP_KEY], undefined);

  const full = fake({ [KEY]: "{broken" });
  full.setItem = () => { throw new Error("quota"); };
  assert.throws(() => update(full, START, () => {}), /quota/);
  assert.equal(full.data[KEY], "{broken");
});

test("兩個分頁交錯存檔，彼此的日期與完成紀錄都不掉", () => {
  const s = fake();
  update(s, START, (m) => setDay(m, D(25), ONE, true));  // 分頁 A 完成 12/25
  update(s, START, (m) => setDay(m, D(26), TWO, false)); // 分頁 B 玩 12/26
  update(s, START, (m) => setDay(m, D(25), ZERO, false)); // 分頁 B 清空 12/25
  update(s, START, (m) => setDay(m, D(27), ONE, true));  // 分頁 A 完成 12/27
  assert.deepEqual(load(s, START).days, { [D(25)]: { marks: ZERO, done: 1 }, [D(26)]: { marks: TWO }, [D(27)]: { marks: ONE, done: 1 } });
});

test("評價連結只帶題號、日期與評價，並提醒送出即公開", () => {
  for (const rating of RATINGS) {
    const url = new URL(issueUrl("2026-12-27", 3, rating));
    assert.equal(url.origin + url.pathname, "https://github.com/CCYu025/daily-lightup/issues/new");
    assert.deepEqual([...url.searchParams.keys()], ["title", "body"]);
    assert.equal(url.searchParams.get("title"), `[評價] 第 3 題：${rating}`);
    assert.match(url.searchParams.get("body"), /2026-12-27 第 3 題[^]*公開/);
  }
});

test("v1 的 key 裡是較新版本，或寫入前一刻才出現較新版本，都不覆寫", () => {
  const newer = v2({}, { v: VERSION + 1 }), old = fake({ [OLD_KEY]: newer });
  assert.equal(load(old, START), null);
  assert.equal(update(old, START, () => {}), false);
  assert.deepEqual(old.data, { [OLD_KEY]: newer });

  const s = fake({ [KEY]: v2({}) });
  assert.equal(update(s, START, () => { s.data[KEY] = newer; }), false); // 讀完到寫入之間被別的頁面換掉
  assert.deepEqual(s.data, { [KEY]: newer });
});

test("頂層欄位壞掉也先備份；首份備份保留，另一格放最近一份", () => {
  const bads = ['{"v":2,"taught":"true","days":{}}', '{"v":2.5,"days":{}}', '{"v":"x","days":{}}'], s = fake();
  for (const bad of bads) {
    s.data[KEY] = bad;
    assert.equal(update(s, START, () => {}), true, bad);
    assert.equal(s.data[LAST_BACKUP_KEY] ?? s.data[BACKUP_KEY], bad);
    assert.equal(s.data[BACKUP_KEY], bads[0]);
  }
});

test("同版本裡不認得的題型會保留", () => {
  const s = fake({ [KEY]: v2({ "moon:2027-01-02": { marks: "0120", done: 1 } }) });
  update(s, START, (m) => setDay(m, D(25), ONE, false));
  assert.deepEqual(load(s, START).days["moon:2027-01-02"], { marks: "0120", done: 1 });
});

test("v1 的前導零索引不會蓋掉正常的那一天", () => {
  assert.deepEqual(migrate({ marks: { 0: ONE, "00": TWO } }, START).days, { [D(25)]: { marks: ONE } });
});

test("寫入先失敗、後成功：兩次改動都會存進去，待存歸零", () => {
  const s = fake(), write = s.setItem, saver = createSaver(() => s, START);
  s.setItem = () => { throw new Error("quota"); };
  saver.add(D(25), (m) => setDay(m, D(25), ONE, true));
  assert.throws(() => saver.flush(), /quota/);
  saver.add(D(26), (m) => setDay(m, D(26), TWO, false));
  assert.throws(() => saver.flush(), /quota/);
  assert.equal(saver.pending, 2);
  s.setItem = write;
  assert.equal(saver.flush(), true);
  assert.equal(saver.pending, 0);
  assert.deepEqual(load(s, START).days, { [D(25)]: { marks: ONE, done: 1 }, [D(26)]: { marks: TWO } });
});

test("v2 存檔升到 v3：進度不變、不補猜測的時間、不算損壞；第一次存檔後 v2 頁面會看到較新版本", () => {
  const old = read("fixtures/save-v2.json"), s = fake({ [KEY]: JSON.stringify(old) });
  assert.deepEqual(load(s, START), { ...old, v: 3 });
  update(s, START, () => {});
  assert.equal(JSON.parse(s.data[KEY]).v, 3);
  assert.equal(s.data[BACKUP_KEY], undefined);
});

test("第一次解完的時間與時刻固定，清空、重玩都不改", () => {
  const s = fake(), put = (...a) => update(s, START, (m) => setDay(m, D(25), ...a));
  put(ONE, false, { time: 10 });
  put(TWO, true, { time: 30, solvedAt: 1000 });
  put(ZERO, false, {});
  put(ONE, true, { time: 5, solvedAt: 2000 });
  update(s, START, (m) => setTime(m, D(25), 999));
  assert.deepEqual(load(s, START).days[D(25)], { marks: ONE, done: 1, time: 30, solvedAt: 1000 });
});

test("兩個分頁玩同一題：先解完的勝出，解完勝過未完成，都未完成取較大秒數", () => {
  const run = (...changes) => {
    const m = migrate(null, START);
    changes.forEach((a) => setDay(m, D(25), ...a));
    return m.days[D(25)];
  };
  const early = [ONE, true, { time: 50, solvedAt: 1000 }], late = [TWO, true, { time: 9, solvedAt: 2000 }];
  assert.deepEqual(run(early, late), { marks: TWO, done: 1, time: 50, solvedAt: 1000 });
  assert.deepEqual(run(late, early), { marks: ONE, done: 1, time: 50, solvedAt: 1000 });
  assert.deepEqual(run(early, [TWO, false, { time: 80 }]), { marks: TWO, done: 1, time: 50, solvedAt: 1000 });
  assert.deepEqual(run([ONE, false, { time: 80 }], [TWO, false, { time: 20 }]), { marks: TWO, time: 80 });
});

test("setTime 只更新未完成的題目，不動盤面；不合法的時間會略過並備份", () => {
  const m = migrate({ v: 3, days: { [D(25)]: { marks: ONE, time: 5 } } }, START);
  setTime(m, D(25), 9); setTime(m, D(26), 9);
  assert.deepEqual(m.days, { [D(25)]: { marks: ONE, time: 9 } });
  for (const bad of [-1, 1.5, "3", null]) {
    const raw = JSON.stringify({ v: 3, taught: false, days: { [D(25)]: { marks: ONE, done: 1, time: bad, solvedAt: bad } } }), s = fake({ [KEY]: raw });
    assert.deepEqual(load(s, START).days[D(25)], { marks: ONE, done: 1 });
    update(s, START, () => {});
    assert.equal(s.data[BACKUP_KEY], raw);
  }
});
