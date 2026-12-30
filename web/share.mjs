export const URL_HOME = "https://ccyu025.github.io/daily-lightup/";

export function formatTime(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return [h && `${h} 小時`, (h || m) && `${m} 分`, `${s} 秒`].filter(Boolean).join(" ");
}

// 只有題號、難度、時間和連勝，不含盤面或燈泡數，不會爆雷。
export function shareText({ date, number, level, time, streak = 0 }) {
  const result = time === undefined ? "💡 點亮了" : `💡 ${formatTime(time)}點亮`;
  return `今晚點燈 ${date} 第 ${number} 題（${level}）\n${result}\n${streak >= 2 ? `連勝 ${streak} 天\n` : ""}${URL_HOME}`;
}

// 手機開系統分享選單，其他環境複製到剪貼簿。回傳 shared、cancelled、copied 或 manual（請玩家自己複製）。
export async function share(text, nav, touch) {
  if (touch && nav.share) {
    try { await nav.share({ text }); return "shared"; }
    catch (err) { if (err?.name === "AbortError") return "cancelled"; }
  }
  try { await nav.clipboard.writeText(text); return "copied"; } catch { return "manual"; }
}
