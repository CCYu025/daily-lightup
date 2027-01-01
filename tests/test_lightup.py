import json
from itertools import combinations
from pathlib import Path

import pytest

from build_puzzles import BATCHES, OUT, render
from lightup.board import Board, is_solution
from lightup.generator import RHYTHM, grade, overlap, stats, within_limits
from lightup.solver import count_solutions, logic_solve

BANK = json.loads(Path(OUT).read_text(encoding="utf-8"))
BOARDS = [Board(tuple(p["rows"])) for p in BANK["puzzles"]]


@pytest.mark.parametrize("i", range(len(BOARDS)))
def test_puzzle_is_fair(i):
    board = BOARDS[i]
    result = logic_solve(board)
    assert result.bulbs is not None, "必須不靠猜測就能解完"
    assert is_solution(board, set(result.bulbs))
    assert count_solutions(board) == 1
    assert grade(board) == BANK["puzzles"][i]["level"] == RHYTHM[i % len(RHYTHM)]
    assert BANK["puzzles"][i]["steps"] == [result.basic_steps, result.advanced_steps]


@pytest.mark.parametrize("i", range(BATCHES[0][0], len(BOARDS)))
def test_new_puzzle_quality(i):
    assert within_limits(BOARDS[i]), stats(BOARDS[i])
    assert overlap(BOARDS[i - 1], BOARDS[i]) <= 0.5, "和前一天看起來太像"


def test_overlap_uses_the_smaller_board():
    a = Board(("##.....",) + (".......",) * 6)
    b = Board(("#.###..",) + (".......",) * 6)
    assert overlap(a, b) == overlap(b, a) == 0.5


def test_no_equivalent_puzzles():
    assert len({b.canonical() for b in BOARDS}) == len(BOARDS) == 180


def test_bank_is_reproducible():
    assert render() == OUT.read_text(encoding="utf-8")


def test_canonical_ignores_rotation_and_mirror():
    b = BOARDS[0]
    turned = Board(tuple("".join(col) for col in zip(*b.rows[::-1])))
    mirrored = Board(tuple(r[::-1] for r in b.rows))
    assert b.canonical() == turned.canonical() == mirrored.canonical()


def test_count_solutions_matches_brute_force():
    """小區域的盤面，用列舉所有燈泡組合的方式核對窮舉 solver。"""
    rows = ("...####", ".#.####", "...####", "#######", "##..###", "##.2###", "#######")
    b = Board(rows)
    truth = sum(is_solution(b, set(s)) for n in range(len(b.whites) + 1)
                for s in combinations(b.whites, n))
    assert truth > 1
    assert count_solutions(b, limit=999) == truth


def test_ambiguous_board_is_rejected():
    b = Board(("..#####",) + ("#######",) * 6)
    assert count_solutions(b) == 2
    assert grade(b) is None


def test_impossible_board_is_rejected():
    b = Board(("4.#####",) + ("#######",) * 6)
    assert count_solutions(b) == 0
    assert grade(b) is None
