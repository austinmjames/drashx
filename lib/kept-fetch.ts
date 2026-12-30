import { useEffect, useState } from "react";

const kept = new Map<string, unknown>(), requests = new Map<string, Promise<unknown>>();
/** Published data by address. What was read once shows again at once. */
export function keptFetch<T>(href: string): Promise<T> {
  if (kept.has(href)) return Promise.resolve(kept.get(href) as T);
  const open = requests.get(href) ?? fetch(href).then(async response => {
    if (!response.ok) throw new Error("unavailable");
    const found: unknown = await response.json();
    kept.set(href, found);
    return found;
  }).finally(() => requests.delete(href));
  requests.set(href, open);
  return open as Promise<T>;
}
export function useKeptFetch<T>(href: string | null): { found?: T; failed: boolean; retry: () => void } {
  const [loaded, setLoaded] = useState<{ href: string; found?: T } | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!href || kept.has(href)) return;
    let left = false;
    keptFetch<T>(href).then(found => { if (!left) setLoaded({ href, found }); }, () => { if (!left) setLoaded({ href }); });
    return () => { left = true; };
  }, [href, attempt]);
  const current = loaded?.href === href ? loaded : null, found = current?.found ?? (href ? kept.get(href) as T | undefined : undefined);
  return { found, failed: Boolean(current) && !found, retry: () => { setLoaded(null); setAttempt(count => count + 1); } };
}
