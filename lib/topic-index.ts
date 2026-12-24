// Claude (#179): pure topic-to-passage index over supplied fixtures. Topics have unique ids,
// explicit aliases and explicit passages; nothing is inferred. Lookup is Unicode-safe: ids, labels
// and aliases are matched by a folded key (canonical form, case, Hebrew points, Greek accents,
// direction marks and final letter forms ignored) while display text keeps its original spelling.
// An alias that would point at two topics is dropped from both and reported, so lookup is never
// ambiguous and never depends on input order. No live topic library, taxonomy or search routes.

import { parseReference } from "@/lib/references";
import { ALL_BOOKS } from "@/scripts/catalog";

export type TopicFixture = { id: string; label: string; aliases?: string[]; passages: string[] };
export type TopicPassage = { osis: string; chapter: number; verseStart: number | null; verseEnd: number | null; key: string };
export type IndexedTopic = { id: string; label: string; aliases: string[]; passages: TopicPassage[] };
export type TopicIssueCode =
  | "invalid-fixture" | "invalid-id" | "duplicate-id" | "invalid-label" | "invalid-alias" | "duplicate-alias" | "ambiguous-alias" | "ambiguous-name"
  | "invalid-passage" | "passage-not-chapter-or-verse" | "reversed-range" | "duplicate-passage" | "no-passages" | "too-many-topics";
export type TopicIssue = { index: number; code: TopicIssueCode; item?: number };
export type TopicIndex = { topics: IndexedTopic[]; issues: TopicIssue[]; find(query: string): IndexedTopic | null };

export const MAX_TOPICS = 500;
const MAX_ALIASES = 20;
const MAX_PASSAGES = 200;
const MAX_TEXT = 100;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const IGNORABLE = /[\u0591-\u05C7\u0300-\u036F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;
const HEBREW_FINALS: Record<string, string> = { "\u05DA": "\u05DB", "\u05DD": "\u05DE", "\u05DF": "\u05E0", "\u05E3": "\u05E4", "\u05E5": "\u05E6" };
const bookOrder = new Map<string, number>(ALL_BOOKS.map((b, i) => [b.osis, i]));
const REVERSED = /(\d+)\s*-\s*(\d+)\s*$/u;
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function foldTopicKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const folded = value.normalize("NFD").replace(IGNORABLE, "").normalize("NFC").toLowerCase()
    .replace(/[\u05DA\u05DD\u05DF\u05E3\u05E5]/gu, ch => HEBREW_FINALS[ch]).replace(/\u03C2/gu, "\u03C3")
    .replace(/\s+/gu, " ").trim();
  return folded === "" ? null : folded;
}

const display = (value: string) => value.normalize("NFC").replace(/\s+/gu, " ").trim();

function passage(raw: unknown): TopicPassage | "invalid-passage" | "passage-not-chapter-or-verse" | "reversed-range" {
  if (typeof raw !== "string") return "invalid-passage";
  const ref = parseReference(raw);
  if (!ref) return "invalid-passage";
  if (ref.chapter === null) return "passage-not-chapter-or-verse";
  if (ref.verseStart === null) return { osis: ref.osis, chapter: ref.chapter, verseStart: null, verseEnd: null, key: `${ref.osis} ${ref.chapter}` };
  // The shared parser clamps a backwards range instead of rejecting it, so check the text.
  const tail = REVERSED.exec(raw);
  if (tail && Number(tail[2]) < Number(tail[1])) return "reversed-range";
  const verseEnd = ref.verseEnd ?? ref.verseStart;
  return { osis: ref.osis, chapter: ref.chapter, verseStart: ref.verseStart, verseEnd, key: `${ref.osis} ${ref.chapter}:${ref.verseStart}-${verseEnd}` };
}

const comparePassages = (a: TopicPassage, b: TopicPassage) =>
  bookOrder.get(a.osis)! - bookOrder.get(b.osis)! || a.chapter - b.chapter || (a.verseStart ?? 0) - (b.verseStart ?? 0) || (a.verseEnd ?? 0) - (b.verseEnd ?? 0);

export function buildTopicIndex(fixtures: unknown): TopicIndex {
  const issues: TopicIssue[] = [];
  const accepted: { index: number; topic: IndexedTopic; idKey: string; labelKey: string; aliasKeys: string[] }[] = [];
  const find = (): IndexedTopic | null => null;
  if (!Array.isArray(fixtures)) return { topics: [], issues: [{ index: -1, code: "invalid-fixture" }], find };
  const ids = new Set<string>();

  fixtures.forEach((raw, index) => {
    if (index >= MAX_TOPICS) { if (index === MAX_TOPICS) issues.push({ index, code: "too-many-topics" }); return; }
    const bad = (code: TopicIssueCode, item?: number) => { issues.push(item === undefined ? { index, code } : { index, code, item }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-fixture"); return; }
    const r = raw as Partial<TopicFixture>;
    const before = issues.length;
    const id = typeof r.id === "string" && ID.test(r.id) ? r.id : null;
    if (!id) bad("invalid-id"); else if (ids.has(id)) bad("duplicate-id");
    const labelKey = typeof r.label === "string" && r.label.length <= MAX_TEXT ? foldTopicKey(r.label) : null;
    if (!labelKey) bad("invalid-label");

    const aliases: string[] = [];
    const aliasKeys: string[] = [];
    const ownKeys = new Set<string>([...(id ? [id] : []), ...(labelKey ? [labelKey] : [])]);
    if (r.aliases !== undefined && (!Array.isArray(r.aliases) || r.aliases.length > MAX_ALIASES)) bad("invalid-alias");
    else (r.aliases ?? []).forEach((alias, i) => {
      const key = typeof alias === "string" && alias.length <= MAX_TEXT ? foldTopicKey(alias) : null;
      if (!key) { bad("invalid-alias", i); return; }
      if (ownKeys.has(key)) { bad("duplicate-alias", i); return; }
      ownKeys.add(key); aliases.push(display(alias)); aliasKeys.push(key);
    });

    const passages: TopicPassage[] = [];
    if (!Array.isArray(r.passages) || r.passages.length === 0 || r.passages.length > MAX_PASSAGES) bad("no-passages");
    else {
      const seen = new Set<string>();
      r.passages.forEach((p, i) => {
        const parsed = passage(p);
        if (typeof parsed === "string") { bad(parsed, i); return; }
        if (seen.has(parsed.key)) { bad("duplicate-passage", i); return; }
        seen.add(parsed.key); passages.push(parsed);
      });
    }
    // Only structural problems drop a topic; duplicate aliases and passages were already skipped above.
    const fatal = issues.slice(before).some(i => i.code !== "duplicate-alias" && i.code !== "duplicate-passage");
    if (fatal || !id || !labelKey) return;
    ids.add(id);
    accepted.push({ index, topic: { id, label: display(r.label as string), aliases: aliases.sort(cmp), passages: passages.sort(comparePassages) }, idKey: id, labelKey, aliasKeys });
  });

  // A name (id, label or alias, by folded key) claimed by two different topics is ambiguous and
  // resolves to neither: colliding aliases are dropped from every topic involved, and colliding
  // ids or labels are reported (the topics stay listed but cannot be found by that name). Which
  // topic came first never matters.
  const owners = new Map<string, Set<string>>();
  for (const a of accepted) for (const key of [a.idKey, a.labelKey, ...a.aliasKeys]) (owners.get(key) ?? owners.set(key, new Set()).get(key)!).add(a.topic.id);
  const lookup = new Map<string, IndexedTopic>();
  for (const a of accepted) {
    const keepAlias = (key: string) => owners.get(key)!.size === 1;
    const dropped = a.aliasKeys.filter(k => !keepAlias(k));
    if (dropped.length) {
      issues.push(...dropped.map(() => ({ index: a.index, code: "ambiguous-alias" as const })));
      a.topic.aliases = a.topic.aliases.filter(alias => keepAlias(foldTopicKey(alias)!));
    }
    for (const key of new Set([a.idKey, a.labelKey])) if (!keepAlias(key)) issues.push({ index: a.index, code: "ambiguous-name" });
    for (const key of [a.idKey, a.labelKey, ...a.aliasKeys]) if (keepAlias(key)) lookup.set(key, a.topic);
  }
  const topics = accepted.map(a => a.topic).sort((a, b) => cmp(foldTopicKey(a.label)!, foldTopicKey(b.label)!) || cmp(a.id, b.id));
  issues.sort((a, b) => a.index - b.index);
  return { topics, issues, find: query => { const key = foldTopicKey(query); return key ? lookup.get(key) ?? null : null; } };
}
