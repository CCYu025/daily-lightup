// 純邏輯，不碰 DOM，所以能直接用 node --test 測。
export const SIZE = 7;
export const EMPTY = 0, BULB = 1, DOT = 2;
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DAY = 86400000;

// 台北固定為 UTC+8、沒有日光節約，換算成「從 1970 起的第幾天」就不受裝置時區影響。
export const taipeiDay = (ms) => Math.floor((ms + 8 * 3600000) / DAY);
export const startDay = (iso) => Date.parse(iso + "T00:00:00Z") / DAY;
// 第幾題，從 0 起算。裝置時鐘早於上線日時，當成第 1 題。
export const dayNumber = (ms, iso) => Math.max(0, taipeiDay(ms) - startDay(iso));
export const dateOf = (n, iso) => new Date((startDay(iso) + n) * DAY);

// 星圖固定每 30 題一輪，和題庫有幾題無關。
export const CYCLE = 30;
export const cycleOf = (n) => Math.floor(n / CYCLE);

export function parse(rows) {
  const cells = rows.join(""), W = rows[0].length, H = rows.length; // 教學用的盤面比 7x7 小
  const lines = Array.from(cells, () => []);
  const around = Array.from(cells, () => []);
  for (let i = 0; i < cells.length; i++) {
    const r = Math.floor(i / W), c = i % W;
    for (const [dr, dc] of DIRS) {
      let y = r + dr, x = c + dc, first = true;
      while (y >= 0 && y < H && x >= 0 && x < W && cells[y * W + x] === ".") {
        if (first) around[i].push(y * W + x);
        lines[i].push(y * W + x);
        first = false; y += dr; x += dc;
      }
    }
  }
  return { cells, lines, around, width: W };
}

// 回傳每格是否被照亮、哪些燈泡互照、每個數字的狀態，以及是否完成。
// stuck：全亮又沒有互照，只剩數字不對。這時再加燈一定會互照，得換位置。
export function judge(board, marks) {
  const { cells, lines, around } = board;
  const lit = new Set(), clash = new Set(), clue = new Map();
  let ok = true;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === "." && marks[i] === BULB) {
      lit.add(i);
      for (const j of lines[i]) { lit.add(j); if (marks[j] === BULB) clash.add(i); }
    } else if (cells[i] >= "0" && cells[i] <= "4") {
      const n = around[i].filter((j) => marks[j] === BULB).length, want = Number(cells[i]);
      clue.set(i, n === want ? "met" : n > want ? "over" : "short");
      if (n !== want) ok = false;
    }
  }
  const dark = [...cells].filter((ch, i) => ch === "." && !lit.has(i)).length;
  const full = dark === 0 && clash.size === 0;
  return { lit, clash, clue, dark, solved: full && ok, stuck: full && !ok };
}

export const encode = (marks) => marks.join("");
export function decode(text, board) {
  const valid = typeof text === "string" && text.length === SIZE * SIZE && /^[012]+$/.test(text);
  return Array.from(board.cells, (ch, i) => (valid && ch === "." ? Number(text[i]) : EMPTY));
}
