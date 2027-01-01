/**
 * Which edition to read first, and which to fall back to when a verse is missing (#59, #60, #61).
 * A ranking belongs to one book category and one kind of text, and optionally to one project.
 * It only names editions. The reader still shows nothing but the editions a chapter really offers.
 */
import { bookRef, readerCollectionForBook } from "./library";

export type TextKind = "translation" | "original";
export const MAX_RANKED = 5;

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isSlug = (value: unknown): value is string => typeof value === "string" && value.length <= 80 && slug.test(value);

/** Tanakh, New Testament and so on. A book outside the library stands alone. */
export function rankingCategory(book: string): string {
  return bookRef(book) ? readerCollectionForBook(book) ?? book : book;
}

/** Null for anything that is not a short list of different editions. An empty list means "the default". */
export function parseRanking(value: unknown): string[] | null {
  return Array.isArray(value) && value.length <= MAX_RANKED && value.every(isSlug) && new Set(value).size === value.length ? value : null;
}

/** `account` and `revision` are what the page knew when the reader chose. */
export type RankingInput = { account: string; revision: number; project: string | null; category: string; kind: TextKind; editions: string[] };
export function parseRankingInput(value: unknown): RankingInput | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>, editions = parseRanking(row.editions);
  return editions && typeof row.account === "string" && /^[0-9a-f-]{36}$/.test(row.account) && Number.isSafeInteger(row.revision) && Number(row.revision) >= 0
    && isSlug(row.category) && (row.kind === "translation" || row.kind === "original") && (row.project === null || (isSlug(row.project)))
    ? { account: row.account, revision: Number(row.revision), project: row.project as string | null, category: row.category, kind: row.kind, editions } : null;
}

/** Puts an edition at one rank. Choosing nothing ends the list there; an edition never appears twice. */
export function rankEdition(ranking: readonly string[], rank: number, edition: string | null): string[] {
  if (!edition) return ranking.slice(0, rank);
  return [...ranking.slice(0, rank).filter(item => item !== edition), edition, ...ranking.slice(rank + 1).filter(item => item !== edition)].slice(0, MAX_RANKED);
}

/** The ranked editions this chapter offers, in order. */
export function availableRanking<T extends { slug: string }>(ranking: readonly string[], choices: readonly T[] | undefined): T[] {
  return ranking.flatMap(item => choices?.find(choice => choice.slug === item) ?? []);
}

export const rankingKey = (kind: TextKind, category: string, project?: string) => `drashx-text-ranking:${project ?? ""}:${category}:${kind}`;
