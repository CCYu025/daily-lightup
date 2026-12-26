# daily-lightup

- 回覆與文件用繁體中文，code 與專有名詞保留英文。
- 由 Claude 主導開發，目標是維持低維護：不加後端、帳號、付費 API 或打包工具。
- `web/puzzles.json` 由 `build_puzzles.py` 產生，不手改。上線後不要改動已出過的題目順序，擴充時接在後面，否則玩家的進度會對不上。
- 目標、時程與每日流程見 `ROADMAP.md`，每天的 PR 要同步更新狀態。
- 進度存檔在 `web/store.mjs`，改格式要升 `VERSION`、寫轉換，並保留 `tests/fixtures/` 的舊存檔測試。
- 規則判定有 Python（`lightup/board.py`）與 JS（`web/logic.mjs`）兩份，改一邊就要改另一邊，`tests/logic.test.mjs` 會交叉核對。
- repo 公開，不放個人或公司資料。
- 送出前跑 `python -m pytest` 與 `node --test "tests/*.test.mjs"`。
