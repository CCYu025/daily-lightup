"""盤面表示。

一個盤面是 7 行字串：
  "."     白格
  "#"     沒有數字的黑格
  "0"-"4" 有數字的黑格，表示上下左右相鄰的燈泡數
"""
from __future__ import annotations

from dataclasses import dataclass
from functools import cached_property

SIZE = 7
Cell = tuple[int, int]
DIRS = ((-1, 0), (1, 0), (0, -1), (0, 1))


@dataclass(frozen=True)
class Board:
    rows: tuple[str, ...]

    def __post_init__(self) -> None:
        if len(self.rows) != SIZE or any(len(r) != SIZE for r in self.rows):
            raise ValueError(f"盤面必須是 {SIZE}x{SIZE}")
        if set("".join(self.rows)) - set(".#01234"):
            raise ValueError("盤面含有不合法的字元")

    @cached_property
    def whites(self) -> tuple[Cell, ...]:
        return tuple((r, c) for r in range(SIZE) for c in range(SIZE) if self.rows[r][c] == ".")

    @cached_property
    def clues(self) -> dict[Cell, int]:
        return {(r, c): int(ch) for r, row in enumerate(self.rows)
                for c, ch in enumerate(row) if ch.isdigit()}

    @cached_property
    def sees(self) -> dict[Cell, frozenset[Cell]]:
        """每個白格往四個方向能照到的白格，不含自己。"""
        out = {}
        for r, c in self.whites:
            seen = set()
            for dr, dc in DIRS:
                y, x = r + dr, c + dc
                while 0 <= y < SIZE and 0 <= x < SIZE and self.rows[y][x] == ".":
                    seen.add((y, x))
                    y, x = y + dr, x + dc
            out[r, c] = frozenset(seen)
        return out

    @cached_property
    def around(self) -> dict[Cell, tuple[Cell, ...]]:
        """每個數字格上下左右的白格。"""
        whites = set(self.whites)
        return {(r, c): tuple((r + dr, c + dc) for dr, dc in DIRS if (r + dr, c + dc) in whites)
                for r, c in self.clues}

    def canonical(self) -> tuple[str, ...]:
        """8 種旋轉與鏡射中字典序最小的一個，用來排除等價題。"""
        forms, rows = [], self.rows
        for _ in range(4):
            rows = tuple("".join(col) for col in zip(*rows[::-1]))
            forms += [rows, tuple(r[::-1] for r in rows)]
        return min(forms)


def is_solution(board: Board, bulbs: set[Cell]) -> bool:
    if not bulbs <= set(board.whites):
        return False
    if any(board.sees[b] & bulbs for b in bulbs):
        return False
    if any(sum(n in bulbs for n in board.around[k]) != v for k, v in board.clues.items()):
        return False
    return all(w in bulbs or board.sees[w] & bulbs for w in board.whites)
