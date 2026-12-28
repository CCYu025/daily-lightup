import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BULB, EMPTY, dayNumber, dateOf, decode, encode, judge, parse } from "../web/logic.mjs";
import { STEPS } from "../web/tutorial.mjs";
import { cycle, hint } from "../web/view.mjs";

const bank = JSON.parse(readFileSync(new URL("../web/puzzles.json", import.meta.url)));
const answers = JSON.parse(execFileSync("python3", ["tests/answers.py"], {
  cwd: new URL("..", import.meta.url), encoding: "utf8" }));

test("每題的 Python 解答，網頁也判定為完成；少一顆燈泡就不算", () => {
  bank.puzzles.forEach((p, n) => {
    const board = parse(p.rows), marks = Array(49).fill(EMPTY);
    answers[n].forEach((i) => (marks[i] = BULB));
    assert.ok(judge(board, marks).solved, `第 ${n + 1} 題`);
    assert.ok(!judge(board, marks.with(answers[n][0], EMPTY)).solved);
  });
});

test("互照、數字超過、未照亮都會被指出", () => {
  const rows = ["1......", ".......", ".......", ".......", ".......", ".......", "......."];
  const board = parse(rows), marks = Array(49).fill(EMPTY).with(1, BULB).with(7, BULB).with(3, BULB);
  const s = judge(board, marks);
  assert.deepEqual([...s.clash].sort(), [1, 3]);
  assert.equal(s.clue.get(0), "over");
  assert.ok(s.dark > 0 && !s.solved);
});

test("換題時間是台北午夜，且不受裝置時區影響", () => {
  const at = (iso) => dayNumber(Date.parse(iso), "2026-12-25");
  assert.equal(at("2026-12-25T00:00:00+08:00"), 0);
  assert.equal(at("2026-12-25T23:59:59+08:00"), 0);
  assert.equal(at("2026-12-26T00:00:00+08:00"), 1);
  assert.equal(at("2027-01-24T00:00:00+08:00"), 30);
  assert.equal(at("2020-01-01T00:00:00Z"), 0);
  assert.equal(dateOf(7, "2026-12-25").toISOString().slice(0, 10), "2027-01-01");
});

test("進度可還原，壞掉的進度變成空白盤面", () => {
  const board = parse(bank.puzzles[0].rows);
  const i = board.cells.indexOf("."), marks = Array(49).fill(EMPTY).with(i, BULB);
  assert.deepEqual(decode(encode(marks), board), marks);
  for (const bad of [undefined, "", "abc", "9".repeat(49), 5]) {
    assert.ok(decode(bad, board).every((m) => m === EMPTY));
  }
  assert.equal(decode("1".repeat(49), board)[board.cells.indexOf("#")], EMPTY);
});

test("教學每一步一開始都沒過關，照提示操作就能過關", () => {
  const taps = [[4], [3], [3, 6, 9, 15]];
  STEPS.forEach(({ rows, bulbs = [], goal }, n) => {
    const board = parse(rows);
    let marks = Array.from(board.cells, (_, i) => (bulbs.includes(i) ? BULB : EMPTY));
    assert.ok(!goal(judge(board, marks), marks), `第 ${n + 1} 步`);
    for (const i of taps[n]) { assert.equal(board.cells[i], "."); marks = cycle(marks, i); }
    assert.ok(goal(judge(board, marks), marks), `第 ${n + 1} 步`);
  });
});

test("教學最後一題只有一個解", () => {
  const board = parse(STEPS.at(-1).rows);
  const whites = [...board.cells].flatMap((ch, i) => (ch === "." ? [i] : []));
  let count = 0;
  for (let m = 0; m < 2 ** whites.length; m++) {
    const marks = Array(board.cells.length).fill(EMPTY);
    whites.forEach((i, k) => { if (m & (2 ** k)) marks[i] = BULB; });
    if (judge(board, marks).solved) count++;
  }
  assert.equal(count, 1);
});

test("全亮但數字不對時，指出是哪個數字（2026-12-28 模擬試玩的第 4 題盤面）", () => {
  const board = parse(bank.puzzles[3].rows), marks = Array(49).fill(EMPTY);
  for (const [r, c] of [[1, 3], [3, 4], [4, 1], [4, 3], [4, 7], [5, 2], [7, 6]]) marks[(r - 1) * 7 + c - 1] = BULB;
  const s = judge(board, marks);
  assert.ok(s.stuck && !s.solved);
  assert.deepEqual([...s.clue].filter(([, v]) => v !== "met"), [[3 * 7 + 5, "short"]]);
  assert.match(hint(s), /圈起來/);

  assert.ok(!judge(board, Array(49).fill(EMPTY)).stuck);
  const done = Array(49).fill(EMPTY);
  answers[3].forEach((i) => (done[i] = BULB));
  assert.ok(!judge(board, done).stuck);
});
