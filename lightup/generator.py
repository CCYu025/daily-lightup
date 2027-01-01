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


# 第 31 題起的收題範圍，取自前 30 題的實際統計，擋掉太空、太滿或一眼看穿的盤面
LIMITS = {"bulbs": (6, 13), "blacks": (10, 15), "clues": (4, 11), "zeros": (0, 5), "advanced": (0, 7)}
SPARE = 10  # 每種難度多產幾題，排順序時才有得挑


def stats(board: Board) -> dict[str, int]:
    result, text = logic_solve(board), "".join(board.rows)
    return {"bulbs": len(result.bulbs), "blacks": len(text) - text.count("."),
            "clues": sum(ch.isdigit() for ch in text), "zeros": text.count("0"),
            "basic": result.basic_steps, "advanced": result.advanced_steps}


def within_limits(board: Board) -> bool:
    found = stats(board)
    return all(low <= found[key] <= high for key, (low, high) in LIMITS.items())


def overlap(a: Board, b: Board) -> float:
    """黑格位置重疊的比例：交集除以黑格較少那題的黑格數。"""
    blacks = [{i for i, ch in enumerate("".join(x.rows)) if ch != "."} for x in (a, b)]
    return len(blacks[0] & blacks[1]) / min(map(len, blacks))


def build_bank(count: int, seed: int, before: list[Board] | None = None) -> list[Board]:
    """依 RHYTHM 排出 count 題，保證唯一解且沒有旋轉或鏡射的重複題。

    before 是已經排好的題目：新題接在後面，不和它們重複，並套用 LIMITS 與相鄰兩天的重疊限制。
    不給 before 就是最初的 30 題，那時還沒有這些限制；題目已公開，產法不能再變。
    """
    rng = random.Random(seed)
    done = list(before or [])
    need = [RHYTHM[(len(done) + i) % len(RHYTHM)] for i in range(count)]
    quota = {level: need.count(level) + (SPARE if done else 0) for level in RHYTHM}
    pools: dict[str, list[Board]] = {level: [] for level in RHYTHM}
    seen = {board.canonical() for board in done}
    while any(len(pool) < quota[level] for level, pool in pools.items()):
        board = generate(rng)
        if board is None or board.canonical() in seen:
            continue
        level = grade(board)
        if len(pools[level]) >= quota[level] or (done and not within_limits(board)):
            continue
        if count_solutions(board) != 1:
            raise AssertionError("推理規則與窮舉結果不一致")
        seen.add(board.canonical())
        pools[level].append(board)
    if not done:
        return [pools[level].pop(0) for level in need]
    for level in need:
        pick = next(i for i, board in enumerate(pools[level]) if overlap(done[-1], board) <= 0.5)
        done.append(pools[level].pop(pick))
    return done[-count:]
