"""把每題解答的格子編號印成 JSON，給網頁邏輯與瀏覽器測試核對。"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from lightup.board import SIZE, Board  # noqa: E402
from lightup.solver import logic_solve  # noqa: E402

bank = json.loads((ROOT / "web" / "puzzles.json").read_text(encoding="utf-8"))
print(json.dumps([sorted(r * SIZE + c for r, c in logic_solve(Board(tuple(p["rows"]))).bulbs)
                  for p in bank["puzzles"]]))
