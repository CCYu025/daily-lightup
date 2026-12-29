"""把 web/ 整理成要部署的網站。

除了 index.html 與預覽圖，所有檔案放進 v/<內容雜湊>/。模組之間用相對路徑互相 import，
會自動留在同一版；瀏覽器快取裡的舊檔不可能和新檔混用。
"""
import hashlib
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).parent
REFS = ('href="style.css"', 'src="app.mjs"')
PREVIEW = "preview.png"  # 社群網站會記住圖片網址，所以固定放根目錄
# 2026-12-27 以前的 index.html 會找根目錄的 app.mjs 與 style.css。留給還在快取裡的舊頁面，只顯示提示。
OLD_PAGE = 'document.getElementById("status").textContent = "網站更新了，請重新整理頁面。";\n'


def build(web: Path, out: Path) -> str:
    files = sorted(p for p in web.rglob("*") if p.is_file())
    digest = hashlib.sha256()
    for path in files:
        digest.update(path.relative_to(web).as_posix().encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    version = digest.hexdigest()[:12]

    if out.exists():
        shutil.rmtree(out)
    assets = out / "v" / version
    shutil.copytree(web, assets, ignore=shutil.ignore_patterns("index.html", PREVIEW))

    html = (web / "index.html").read_text(encoding="utf-8")
    for ref in REFS:
        if html.count(ref) != 1:
            raise ValueError(f"index.html 應該剛好有一個 {ref}")
        html = html.replace(ref, ref.replace('="', f'="v/{version}/'))
    (out / "index.html").write_text(html, encoding="utf-8")
    (out / "app.mjs").write_text(OLD_PAGE, encoding="utf-8")
    shutil.copy(web / "style.css", out / "style.css")
    shutil.copy(web / PREVIEW, out / PREVIEW)
    return version


if __name__ == "__main__":
    print(build(ROOT / "web", Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site"))
