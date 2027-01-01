"""產生 web/puzzles.json。結果固定，重跑會得到完全相同的題庫。

擴充題庫時在 BATCHES 後面加一批；已經公開的批次不能改，否則玩家的進度會對不上。
"""
import json
from pathlib import Path

from lightup.board import Board
from lightup.generator import build_bank, grade, stats

OUT = Path(__file__).parent / "web" / "puzzles.json"
START = "2026-12-25"  # 第 1 題的台北日期
BATCHES = ((30, 20261225), (150, 20270101))  # (題數, seed)


def render() -> str:
    boards: list[Board] = []
    for count, seed in BATCHES:
        boards += build_bank(count, seed, boards)
    items = []
    for board in boards:
        found = stats(board)
        # steps：推理步數 [基本, 進階]
        items.append("    " + json.dumps({"level": grade(board), "steps": [found["basic"], found["advanced"]],
                                           "rows": list(board.rows)}))
    return f'{{\n  "start": "{START}",\n  "puzzles": [\n' + ",\n".join(items) + "\n  ]\n}\n"


if __name__ == "__main__":
    OUT.write_text(render(), encoding="utf-8")
    print(f"已寫入 {sum(count for count, _ in BATCHES)} 題：{OUT}")
