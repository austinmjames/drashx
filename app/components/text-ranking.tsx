"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { rankingCategory, MAX_RANKED, type TextKind } from "@/lib/text-ranking";
import { createRankingStore, type RankingProblem, type RankingSlot } from "@/lib/text-ranking-store";
import { SelectMenu } from "./select-menu";
import { StatusNotice } from "./status-notice";

const changed = "drashx-text-ranking";
const store = createRankingStore({
  storage: () => localStorage,
  announce: () => window.dispatchEvent(new Event(changed)),
  send: async (method, path, body) => {
    const response = await fetch(path, { method, signal: AbortSignal.timeout(15000), keepalive: method === "PUT",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json().catch(() => null) };
  },
});
function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(changed, callback); window.removeEventListener("storage", callback); };
}

/** Says whose order this page shows: an account, or a guest. */
export function TextRankingAccount({ account }: { account: string | null }) {
  useEffect(() => { store.setAccount(account); }, [account]);
  return null;
}

/** The reader's order of editions for a book's category, and a way to change one rank. */
export function useTextRanking(kind: TextKind, book: string, project: string | undefined, earlierKey: string | null) {
  const category = rankingCategory(book);
  const slot = useMemo<RankingSlot>(() => ({ kind, category, project, earlierKey }), [kind, category, project, earlierKey]);
  const text = useSyncExternalStore(subscribe, () => JSON.stringify(store.read(slot)), () => "[]");
  useEffect(() => { store.want(project); }, [project]);
  const ranking = useMemo(() => JSON.parse(text) as string[], [text]);
  const choose = useCallback((rank: number, edition: string | null) => store.choose(slot, rank, edition), [slot]);
  return [ranking, choose] as const;
}

const problems: Record<RankingProblem, string> = {
  load: "Your saved order could not be loaded.",
  save: "Your choice was not saved.",
  changed: "Your order was changed elsewhere. The latest saved order is shown.",
  account: "You are signed out or using another account.",
  access: "You no longer have access to this project.",
};
/** One notice for both of a book's orders. Nothing while all is saved. */
export function RankingStatus({ book, project }: { book: string; project?: string }) {
  const category = rankingCategory(book);
  const slots = useMemo<RankingSlot[]>(() => (["translation", "original"] as const).map(kind => ({ kind, category, project })), [category, project]);
  const problem = useSyncExternalStore(subscribe, () => store.problem(slots), () => null);
  if (!problem) return null;
  return <div className="mb-4"><StatusNotice tone={problem === "changed" ? "warning" : "error"}
    retry={problem === "account" || problem === "access" ? true : problem === "changed" ? undefined : () => store.retry(slots)}>{problems[problem]}</StatusNotice></div>;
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
