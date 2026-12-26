export function renewingStagingAccess(issue, { now = Date.now, refreshAheadMs = 45_000 } = {}) {
  let current = null, pending = null;
  return async function getAccess() {
    if (current && current.expiresAt - now() > refreshAheadMs) return current.headers;
    if (!pending) {
      pending = Promise.resolve().then(issue).then(next => {
        if (!next || !Number.isFinite(next.expiresAt) || next.expiresAt - now() <= refreshAheadMs || !next.headers) {
          throw new Error("Staging access expires too soon");
        }
        current = next;
        return current.headers;
      }).catch(() => {
        current = null;
        throw new Error("Staging access renewal failed");
      }).finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
