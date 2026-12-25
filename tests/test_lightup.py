import json
from itertools import combinations
from pathlib import Path

import pytest

from build_puzzles import OUT, render
from lightup.board import Board, is_solution
from lightup.generator import RHYTHM, grade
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


def test_no_equivalent_puzzles():
    assert len({b.canonical() for b in BOARDS}) == len(BOARDS) == 30


def test_bank_is_reproducible():
    assert render(len(BOARDS), BANK["seed"]) == OUT.read_text(encoding="utf-8")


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
