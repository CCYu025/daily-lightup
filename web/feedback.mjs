// 評價只透過玩家自己送出的 GitHub Issue 收集。連結只帶題號與評價，不帶進度或任何識別資料。
const NEW_ISSUE = "https://github.com/CCYu025/daily-lightup/issues/new";
export const RATINGS = ["好玩", "普通", "不好玩"];

export function issueUrl(date, number, rating) {
  const body = `題目：${date} 第 ${number} 題\n評價：${rating}\n\n想補充的話寫在這裡（可留空）：\n\n\n---\n送出後就是公開內容，請不要寫個人資料。`;
  return `${NEW_ISSUE}?${new URLSearchParams({ title: `[評價] 第 ${number} 題：${rating}`, body })}`;
}
