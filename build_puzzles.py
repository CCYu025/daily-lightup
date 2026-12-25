"""產生 web/puzzles.json。同樣的 seed 會產生完全相同的題庫。

用法：python build_puzzles.py [--count 30] [--seed 20261225]
"""
import argparse
import json
from pathlib import Path

from lightup.generator import build_bank

OUT = Path(__file__).parent / "web" / "puzzles.json"
START = "2026-12-25"  # 第 1 題的台北日期


def render(count: int, seed: int) -> str:
    items = ",\n".join("    " + json.dumps(p) for p in build_bank(count, seed))
    return f'{{\n  "start": "{START}",\n  "seed": {seed},\n  "puzzles": [\n{items}\n  ]\n}}\n'


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=30)
    ap.add_argument("--seed", type=int, default=20261225)
    args = ap.parse_args()
    OUT.write_text(render(args.count, args.seed), encoding="utf-8")
    print(f"已寫入 {args.count} 題：{OUT}")
