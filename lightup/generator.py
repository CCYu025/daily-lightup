"""產題：隨機盤面 -> 填滿燈泡 -> 標數字 -> 在仍可推理的前提下拿掉數字。"""
from __future__ import annotations

import random

from .board import SIZE, Board, Cell
from .solver import Contradiction, count_solutions, logic_solve

SYMMETRIES = (
    lambda r, c: (SIZE - 1 - r, SIZE - 1 - c),  # 旋轉 180 度
    lambda r, c: (r, SIZE - 1 - c),             # 左右鏡射
    lambda r, c: (c, r),                        # 對角鏡射
)

# 一週的難度節奏，第 1 天從頭開始循環
RHYTHM = ("easy", "easy", "medium", "easy", "medium", "medium", "hard")


def grade(board: Board) -> str | None:
    """回傳難度；無法只靠推理規則解完時回傳 None。"""
    try:
        result = logic_solve(board)
    except Contradiction:
        return None
    if result.bulbs is None:
        return None
    if result.advanced_steps == 0:
        return "easy"
    return "medium" if result.advanced_steps <= 2 else "hard"


def _random_blacks(rng: random.Random) -> set[Cell]:
    sym, target = rng.choice(SYMMETRIES), rng.randint(9, 14)
    blacks: set[Cell] = set()
    while len(blacks) < target:
        cell = rng.randrange(SIZE), rng.randrange(SIZE)
        blacks |= {cell, sym(*cell)}
    return blacks


def _render(blacks: set[Cell], clues: dict[Cell, int]) -> Board:
    return Board(tuple(
        "".join("." if (r, c) not in blacks else str(clues.get((r, c), "#")) for c in range(SIZE))
        for r in range(SIZE)))


def generate(rng: random.Random) -> Board | None:
    """試產一題；這次隨機的盤面不合格時回傳 None。"""
    blacks = _random_blacks(rng)
    base = _render(blacks, {})
    if any(not seen for seen in base.sees.values()):
        return None  # 被黑格完全圍住的白格沒有推理樂趣

    order = list(base.whites)
    rng.shuffle(order)
    bulbs: set[Cell] = set()
    for cell in order:
        if not base.sees[cell] & bulbs:
            bulbs.add(cell)

    clues = {(r, c): sum((r + dr, c + dc) in bulbs for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)))
             for r, c in blacks}
    if grade(_render(blacks, clues)) is None:
        return None
    for cell in rng.sample(sorted(clues), len(clues)):
        fewer = {k: v for k, v in clues.items() if k != cell}
        if grade(_render(blacks, fewer)) is not None:
            clues = fewer
    return _render(blacks, clues)


def build_bank(count: int, seed: int) -> list[dict]:
    """依 RHYTHM 排出 count 題，保證唯一解且沒有旋轉或鏡射的重複題。"""
    rng = random.Random(seed)
    need = [RHYTHM[i % len(RHYTHM)] for i in range(count)]
    pools: dict[str, list[Board]] = {level: [] for level in RHYTHM}
    seen: set[tuple[str, ...]] = set()
    while any(len(pool) < need.count(level) for level, pool in pools.items()):
        board = generate(rng)
        if board is None or board.canonical() in seen:
            continue
        level = grade(board)
        if len(pools[level]) >= need.count(level):
            continue
        if count_solutions(board) != 1:
            raise AssertionError("推理規則與窮舉結果不一致")
        seen.add(board.canonical())
        pools[level].append(board)
    return [{"level": level, "rows": list(pools[level].pop(0).rows)} for level in need]
