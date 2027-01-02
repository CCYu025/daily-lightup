# 今晚點燈（daily-lightup）

每天一題 7×7 點燈邏輯謎題（Light Up / Akari），台北時間午夜換題。純靜態網頁，沒有後端、帳號或追蹤，進度只存在玩家的瀏覽器。解完題可以點連結到 GitHub Issue 留評價，不點就不會送出任何資料。

**[開始玩](https://ccyu025.github.io/daily-lightup/)**，手機和電腦的瀏覽器都能開。

<img src="docs/screenshot.png" width="300" alt="第 1 題解到一半的畫面：黑格上的 3 旁邊放了三顆燈泡，同一排的格子被照亮">

## 怎麼玩
- 在空白格放燈泡，光會往上下左右照，碰到黑格就停。
- 每個空白格都要照亮，燈泡之間不能互相照到。
- 黑格上的數字，是它上下左右緊鄰的燈泡數。
- 同一格一直點，會輪流變成燈泡、小點（提醒自己這裡不放）、空白。

第一次打開會有三步的互動教學。玩過之後，歡迎到 [Issues](https://github.com/CCYu025/daily-lightup/issues) 說說卡在哪裡。

## 每題的保證
- 只有一個解：推理 solver 解完後，再由獨立的窮舉 solver 核對。
- 不用猜：只收 `lightup/solver.py` 裡 5 條推理規則能解完的題目。
- 不重複：旋轉或鏡射後相同的題目會排除。

題庫目前 180 題，用到 2027-06-22，之後從頭循環。

## 開發
```bash
python -m http.server -d web        # 本機試玩
python build_puzzles.py             # 重新產生題庫（結果固定）
python -m pytest                    # 需要 pip install pytest
node --test "tests/*.test.mjs"      # 需要 Node 22
```

| 位置 | 內容 |
|---|---|
| `lightup/` | 盤面、兩個 solver、產題器（只用標準函式庫） |
| `web/` | 上線的網頁，`logic.mjs` 是不碰 DOM 的規則判定 |
| `docs/preview.html` | 分享預覽圖 `web/preview.png` 的原始檔，改了要重新截圖 |
| `build_site.py` | 部署用：把資源放進 `v/<內容雜湊>/`，避免新舊檔混用 |
| `tests/` | Python 與網頁邏輯的測試 |

推到 `main` 後，GitHub Actions 會先跑測試，通過才部署到 GitHub Pages。
