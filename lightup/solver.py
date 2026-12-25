"""兩個互相獨立的 solver。

logic_solve  只用人能說明的推理規則，不猜測。解得完才會收進題庫。
count_solutions  回溯窮舉，用來交叉驗證唯一解。
"""
from __future__ import annotations

from dataclasses import dataclass

from .board import Board, Cell


class Contradiction(Exception):
    pass


@dataclass(frozen=True)
class LogicResult:
    bulbs: frozenset[Cell] | None  # None 表示光靠規則解不完
    basic_steps: int
    advanced_steps: int


def logic_solve(board: Board) -> LogicResult:
    """基本規則
      1. 被照到的格子不能放燈泡。
      2. 數字已滿足，其餘相鄰格不放；剩餘空格數等於還缺的燈泡數，全部放。
      3. 沒被照亮的格子若只剩一個位置能照到它，就放在那裡。
    進階規則（基本規則都用不上時才用）
      4. 某格沒被照亮，而它所有的候選位置都會照到 X，X 就不能放。
      5. 在 X 放燈泡會讓某個數字湊不滿，X 就不能放。
    """
    bulbs: set[Cell] = set()
    empty: set[Cell] = set()
    basic = advanced = 0

    def unknown(cells) -> list[Cell]:
        return [c for c in cells if c not in bulbs and c not in empty]

    def basic_move() -> bool:
        for b in bulbs:
            if board.sees[b] & bulbs:
                raise Contradiction
            if new := unknown(board.sees[b]):
                empty.update(new)
                return True
        for k, want in board.clues.items():
            left = want - sum(c in bulbs for c in board.around[k])
            free = unknown(board.around[k])
            if left < 0 or left > len(free):
                raise Contradiction
            if free and left == 0:
                empty.update(free)
                return True
            if free and left == len(free):
                bulbs.update(free)
                return True
        for w in board.whites:
            if w in bulbs or board.sees[w] & bulbs:
                continue
            spots = unknown({w} | board.sees[w])
            if not spots:
                raise Contradiction
            if len(spots) == 1:
                bulbs.add(spots[0])
                return True
        return False

    def advanced_move() -> bool:
        for w in board.whites:
            if w in bulbs or board.sees[w] & bulbs:
                continue
            spots = unknown({w} | board.sees[w])
            common = frozenset.intersection(*(board.sees[s] for s in spots))
            if new := unknown(common):
                empty.update(new)
                return True
        for k, want in board.clues.items():
            left = want - sum(c in bulbs for c in board.around[k])
            free = set(unknown(board.around[k]))
            for x in unknown(board.whites):
                # 在 X 放燈泡後，free 中被照到的格子都不能再放
                if x not in free and len(free - board.sees[x]) < left:
                    empty.add(x)
                    return True
        return False

    while True:
        if basic_move():
            basic += 1
        elif not unknown(board.whites):
            return LogicResult(frozenset(bulbs), basic, advanced)
        elif advanced_move():
            advanced += 1
        else:
            return LogicResult(None, basic, advanced)


def count_solutions(board: Board, limit: int = 2) -> int:
    """逐一挑候選位置最少的未照亮格子來分支，最多數到 limit。"""
    found: set[frozenset[Cell]] = set()

    def clues_ok(bulbs: set[Cell], banned: set[Cell]) -> bool:
        for k, want in board.clues.items():
            on = sum(c in bulbs for c in board.around[k])
            free = sum(c not in bulbs and c not in banned for c in board.around[k])
            if not on <= want <= on + free:
                return False
        return True

    def search(bulbs: set[Cell], banned: set[Cell]) -> None:
        if len(found) >= limit or not clues_ok(bulbs, banned):
            return
        dark = [w for w in board.whites if w not in bulbs and not board.sees[w] & bulbs]
        if not dark:
            found.add(frozenset(bulbs))
            return
        options = min(([s for s in {w} | board.sees[w] if s not in banned] for w in dark), key=len)
        tried: set[Cell] = set()
        for s in sorted(options):
            search(bulbs | {s}, banned | board.sees[s] | tried)
            tried.add(s)

    search(set(), set())
    return len(found)
