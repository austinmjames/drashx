import { metricsIdentityFence } from "./analytics-budget-settings.mjs";

export function createMetricsReservation(pool, { timeoutMs = 360 } = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 1000)
    throw new RangeError("Use a short reservation timeout");
  let busy = false;
  return async function reserve() {
    if (busy) return false;
    busy = true;
    let finished = false;
    let timer;
    let client;
    let released = false;
    function release(destroy) {
      if (!client || released) return;
      released = true;
      client.release(destroy);
    }
    function discard() {
      try { release(true); } catch { /* denied; never permit delivery on a broken connection */ }
    }
    async function attempt() {
      try {
        client = await pool.connect();
        if (finished) { discard(); return false; }
        const result = await client.query(metricsIdentityFence);
        if (finished) return false;
        const allowed = result?.rows?.length === 1 && result.rows[0]?.allowed === true;
        release(false);
        return allowed;
      } catch {
        discard();
        return false;
      } finally {
        busy = false;
      }
    }
    try {
      return await Promise.race([attempt(), new Promise(resolve => {
        timer = setTimeout(() => {
          finished = true;
          discard();
          resolve(false);
        }, timeoutMs);
      })]);
    } finally {
      finished = true;
      clearTimeout(timer);
    }
  };
}
