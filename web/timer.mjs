// 解題計時。只算頁面開著的時間；兩次點格之間最多算 5 分鐘，放著不玩不會一直累加。
export const LIMIT = 5 * 60 * 1000;

// saved：存檔裡的秒數。untimed：這題以前玩過但沒有時間紀錄，不知道已花多久，所以不計時。
export function createTimer(saved, untimed, clock) {
  let total = (saved ?? 0) * 1000, gap = 0;
  let last = saved === undefined || untimed ? null : clock(); // 有舊秒數就接著算，否則等第一次點格
  let started = last !== null, paused = false;
  const accrue = () => {
    if (last === null) return;
    const now = clock(), add = Math.max(0, Math.min(now - last, LIMIT - gap));
    total += add; gap += add; last = now;
  };
  return {
    get seconds() { return started ? Math.round(total / 1000) : undefined; },
    tap() {
      if (untimed) return;
      accrue();
      started = true; gap = 0; last = clock();
    },
    pause() { accrue(); last = null; paused = true; },
    resume() { if (paused && started) last = clock(); paused = false; },
  };
}
