import re
import struct
from pathlib import Path

import pytest

from build_site import ROOT, build


def test_every_asset_lives_under_one_version(tmp_path):
    out = tmp_path / "site"
    version = build(ROOT / "web", out)
    html = (out / "index.html").read_text(encoding="utf-8")
    refs = [r for r in re.findall(r'(?:src|href)="([^"]+)"', html) if not r.startswith(("data:", "https:"))]
    assert sorted(refs) == [f"v/{version}/app.mjs", f"v/{version}/style.css"]

    assets = out / "v" / version
    assert {p.name for p in assets.iterdir()} == {p.name for p in (ROOT / "web").iterdir()} - {"index.html", "preview.png"}
    assert 'content="https://ccyu025.github.io/daily-lightup/preview.png"' in html
    png = (out / "preview.png").read_bytes()
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", png[16:24]) == (1200, 630)
    # 模組只用相對路徑 import，才會留在同一版
    for path in assets.glob("*.mjs"):
        for target in re.findall(r'(?:from|import)\s*\(?\s*"([^"]+)"', path.read_text(encoding="utf-8")):
            assert target.startswith("./") and (assets / target).is_file(), (path.name, target)
    assert 'new URL("puzzles.json", import.meta.url)' in (assets / "app.mjs").read_text(encoding="utf-8")
    assert "重新整理" in (out / "app.mjs").read_text(encoding="utf-8")  # 給快取裡的舊首頁
    assert (out / "style.css").is_file()


def test_version_follows_content(tmp_path):
    web = tmp_path / "web"
    web.mkdir()
    (web / "index.html").write_text('<link href="style.css"><script src="app.mjs"></script>', encoding="utf-8")
    (web / "app.mjs").write_text("1", encoding="utf-8")
    (web / "style.css").write_text("a{}", encoding="utf-8")
    (web / "preview.png").write_bytes(b"")
    first = build(web, tmp_path / "a")
    assert build(web, tmp_path / "b") == first
    (web / "style.css").write_text("b{}", encoding="utf-8")
    assert build(web, tmp_path / "a") != first
    assert len(list((tmp_path / "a" / "v").iterdir())) == 1  # 重建時清掉舊版

    (web / "index.html").write_text("<p>", encoding="utf-8")
    with pytest.raises(ValueError):
        build(web, tmp_path / "c")
