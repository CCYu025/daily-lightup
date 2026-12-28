import { BULB, EMPTY, judge, parse } from "./logic.mjs";
import { cycle, makeCells, paint } from "./view.mjs";

export const STEPS = [
  {
    rows: ["....", ".#..", "...."],
    ask: "點任何一格，放一顆燈泡。",
    done: "光會往上下左右照，碰到黑格就停。",
    goal: (s, marks) => marks.includes(BULB),
  },
  {
    rows: ["...."], bulbs: [0, 3],
    ask: "兩顆燈泡互相照到了，這樣不行。點其中一顆試試。",
    done: "小點是提醒自己「這裡不放」，不會擋光。同一格一直點，會輪流變成燈泡、小點、空白。",
    goal: (s, marks) => marks.includes(BULB) && s.clash.size === 0,
  },
  {
    rows: ["....", "0..2", "...1", "...."],
    ask: "數字是它緊鄰的燈泡數，放對了會變暗。0 旁邊都不能放，2 旁邊只剩兩格能放。照亮所有格子吧。",
    done: "就是這樣。每天的題目都能這樣一步步推出來，不用猜。",
    goal: (s) => s.solved,
  },
];

// 一打開就從第一步開始。看完、跳過或按 Esc 都會呼叫 onClose。
export function startTutorial(dialog, onClose) {
  if (!dialog.showModal) return onClose(); // 太舊的瀏覽器：改看文字規則
  const $ = (name) => dialog.querySelector(`[data-t="${name}"]`);
  const grid = $("board"), text = $("text"), next = $("next");
  let step = 0;

  function show() {
    const { rows, bulbs = [], ask, done, goal } = STEPS[step];
    const board = parse(rows);
    let marks = Array.from(board.cells, (_, i) => (bulbs.includes(i) ? BULB : EMPTY));
    let passed = false;
    const draw = () => {
      const state = judge(board, marks);
      paint(cells, board, marks, state);
      passed ||= goal(state, marks); // 過關後繼續點著玩，不會退回未完成
      text.textContent = passed ? done : ask;
      next.disabled = !passed;
    };
    const cells = makeCells(grid, board, (i) => { marks = cycle(marks, i); draw(); });
    $("step").textContent = `${step + 1} / ${STEPS.length}`;
    next.textContent = step === STEPS.length - 1 ? "開始今天的題目" : "下一步";
    draw();
  }

  next.onclick = () => { if (++step < STEPS.length) show(); else dialog.close(); };
  $("skip").onclick = () => dialog.close();
  dialog.onclose = onClose;
  show();
  dialog.showModal();
}
