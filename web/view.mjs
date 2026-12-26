import { BULB, DOT } from "./logic.mjs";

// 正式盤面和教學盤面共用的格子畫法。
export function makeCells(root, board, onTap) {
  root.style.setProperty("--cols", board.width);
  const els = Array.from(board.cells, (ch, i) => {
    const white = ch === ".";
    const el = document.createElement(white ? "button" : "div");
    el.className = white ? "cell" : "cell wall";
    if (white) { el.type = "button"; el.addEventListener("click", () => onTap(i)); }
    else if (ch !== "#") el.textContent = ch;
    el.dataset.i = i;
    return el;
  });
  root.replaceChildren(...els);
  return els;
}

export function paint(els, board, marks, state) {
  els.forEach((el, i) => {
    if (board.cells[i] !== ".") {
      el.className = `cell wall ${state.clue.get(i) ?? ""}`;
      return;
    }
    const bulb = marks[i] === BULB, dot = marks[i] === DOT, lit = state.lit.has(i), clash = state.clash.has(i);
    el.className = ["cell", lit && "lit", bulb && "bulb", dot && "dot", clash && "clash"].filter(Boolean).join(" ");
    el.setAttribute("aria-label",
      `第 ${Math.floor(i / board.width) + 1} 列第 ${(i % board.width) + 1} 行，`
      + (clash ? "燈泡，和其他燈泡互照" : bulb ? "燈泡" : dot ? "標記不放" : "空白")
      + (lit && !bulb ? "，已照亮" : ""));
  });
}

// 空白 -> 燈泡 -> 標記 -> 空白。回傳新陣列；不用 Array.prototype.with，iOS 15 以下沒有。
export function cycle(marks, i) {
  const next = marks.slice();
  next[i] = (marks[i] + 1) % 3;
  return next;
}
