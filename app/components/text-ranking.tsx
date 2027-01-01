"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { parseRanking, rankEdition, rankingCategory, rankingKey, MAX_RANKED, type TextKind } from "@/lib/text-ranking";
import { SelectMenu } from "./select-menu";

// This browser answers at once. A signed-in account is read once per project and page load, and wins.
const changed = "drashx-text-ranking";
const memory = new Map<string, string>(), parsed = new Map<string, string[]>();
const wanted = new Set<string>(), loaded = new Set<string>(), touched = new Set<string>();
const none: string[] = [];
let signedIn = false;

function read(key: string): string | null {
  const held = memory.get(key);
  if (held !== undefined) return held;
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, editions: string[]) {
  const text = JSON.stringify(editions);
  try { localStorage.setItem(key, text); memory.delete(key); } catch { memory.set(key, text); }
}
function rankingOf(text: string): string[] {
  let list = parsed.get(text);
  if (!list) {
    try { list = parseRanking(JSON.parse(text)) ?? none; } catch { list = none; }
    parsed.set(text, list);
  }
  return list;
}
const announce = () => window.dispatchEvent(new Event(changed));
function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(changed, callback); window.removeEventListener("storage", callback); };
}

function loadAccount(project: string) {
  if (!signedIn || loaded.has(project)) return;
  loaded.add(project);
  fetch(`/api/account/text-rankings${project ? `?project=${encodeURIComponent(project)}` : ""}`, { signal: AbortSignal.timeout(15000) })
    .then(response => response.ok ? response.json() as Promise<{ rankings?: { category: string; kind: TextKind; editions: unknown }[] }> : null)
    .then(body => {
      for (const row of body?.rankings ?? []) {
        const editions = parseRanking(row.editions), key = rankingKey(row.kind, row.category, project || undefined);
        if (editions && !touched.has(key)) write(key, editions);
      }
      if (body?.rankings?.length) announce();
    }, () => { /* This browser's own order stays in use. */ });
}

/** Mounted only for a signed-in account. */
export function TextRankingAccount() {
  useEffect(() => { signedIn = true; wanted.forEach(loadAccount); }, []);
  return null;
}

/**
 * The reader's order of editions for a book's category. A choice made for one book before orders
 * covered a category still counts for that book until the category has an order.
 */
export function useTextRanking(kind: TextKind, book: string, project: string | undefined, earlierKey: string | null) {
  const category = rankingCategory(book), key = rankingKey(kind, category, project);
  const text = useSyncExternalStore(subscribe, useCallback(() => {
    const own = read(key);
    if (own !== null) return own;
    const earlier = earlierKey ? read(earlierKey) : null;
    return earlier && /^[a-z0-9-]{1,80}$/.test(earlier) ? JSON.stringify([earlier]) : "[]";
  }, [key, earlierKey]), () => "[]");
  useEffect(() => { wanted.add(project ?? ""); loadAccount(project ?? ""); }, [project]);
  const ranking = rankingOf(text);
  const choose = useCallback((rank: number, edition: string | null) => {
    const editions = rankEdition(ranking, rank, edition);
    touched.add(key);
    write(key, editions);
    announce();
    if (signedIn) void fetch("/api/account/text-rankings", { method: "PUT", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ project: project ?? null, category, kind, editions }) }).catch(() => { /* Kept in this browser. */ });
  }, [ranking, key, project, category, kind]);
  return [ranking, choose] as const;
}

/** What to show when the first choice lacks a verse: one menu, and one more after each choice. */
export function FallbackSelects({ ranking, choices, end, onChoose }: {
  ranking: readonly string[];
  choices: readonly { slug: string; title: string; compactTitle?: string }[];
  /** What the list ends with. */
  end: string;
  onChoose: (rank: number, edition: string | null) => void;
}) {
  if (!ranking.length) return null;
  const open = choices.filter(choice => !ranking.includes(choice.slug));
  const ranks = ranking.slice(1).map((_, index) => index + 1);
  if (open.length && ranking.length < MAX_RANKED) ranks.push(ranking.length);
  return ranks.map(rank => <div key={rank} className="grid gap-1.5">
    <span>{rank === 1 ? "If a verse is missing" : "Then"}</span>
    <SelectMenu fullWidth label={rank === 1 ? "If a verse is missing" : `Then, choice ${rank + 1}`} value={ranking[rank] ?? ""}
      options={[{ value: "", label: end }, ...rankOptions(ranking[rank], [...choices.filter(choice => choice.slug === ranking[rank]), ...open])]}
      onChange={value => onChoose(rank, value || null)} />
  </div>);
}

/** Keeps a choice this chapter does not offer visible, instead of showing the default as if it were chosen. */
export function rankOptions(selected: string | undefined, choices: readonly { slug: string; title: string; compactTitle?: string }[]) {
  return [...(selected && !choices.some(choice => choice.slug === selected) ? [{ value: selected, label: "Your choice (not in this chapter)" }] : []),
    ...choices.map(choice => ({ value: choice.slug, label: choice.title, compactLabel: choice.compactTitle }))];
}
