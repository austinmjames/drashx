// Claude (#184): independent pure validator for project glossary entries: a term, its preferred
// translation, a locale, an optional context and a case rule. No persistence, editor integration or
// data import, and no shared code with the style-guide work. Input is language-neutral: any Unicode
// text is accepted (Hebrew, Greek, Arabic, CJK, ...); only control and direction-override
// characters are refused. A missing locale means "any language" and is stored as "und".

export const GLOSSARY_CASE_RULES = ["exact", "ignore", "match-source"] as const;
// exact: the term matches only in this exact case. ignore: case-insensitive match, translation as
// written. match-source: case-insensitive match, translation capitalization follows the source.
export type GlossaryCaseRule = (typeof GLOSSARY_CASE_RULES)[number];
export type GlossaryEntryInput = { id: string; term: string; translation: string; locale?: string; context?: string; caseRule?: GlossaryCaseRule; note?: string; tags?: string[] };
export type GlossaryEntry = { id: string; term: string; translation: string; locale: string; context: string | null; caseRule: GlossaryCaseRule; /** Left out when empty. */ note?: string; tags?: string[] };
export type GlossaryIssueCode =
  | "invalid-entry" | "invalid-id" | "duplicate-id" | "invalid-term" | "invalid-translation" | "invalid-locale" | "invalid-context"
  | "invalid-note" | "invalid-tags" | "invalid-case-rule" | "duplicate-entry" | "conflicting-entry" | "too-many-entries";
export type GlossaryIssue = { index: number; code: GlossaryIssueCode };
export type GlossaryValidation = { entries: GlossaryEntry[]; issues: GlossaryIssue[] };

export const NEUTRAL_LOCALE = "und";
export const MAX_GLOSSARY_ENTRIES = 5000;
const MAX_TERM = 200;
const MAX_TRANSLATION = 500;
const MAX_CONTEXT = 200;
const MAX_LOCALE = 35;
export const GLOSSARY_NOTE_LIMIT = 2000;
export const GLOSSARY_TAG_LIMITS = { count: 10, length: 40 } as const;
// C0/C1 controls (tab, newline and carriage return count as whitespace), line/paragraph separators, bidi embeddings, overrides and isolates, BOM.
const FORBIDDEN = /[\u0000-\u0008\u000B\u000c\u000e-\u001f\u007F-\u009f\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]/u;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const caseRules = new Set<string>(GLOSSARY_CASE_RULES);

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string" || FORBIDDEN.test(value)) return null;
  const clean = value.normalize("NFC").replace(/\s+/gu, " ").trim();
  // An empty result is returned as "" and refused by the caller, like any other falsy value.
  return Array.from(clean).length > max ? null : clean;
}

// A note keeps its line breaks and is otherwise stored as written.
function noteText(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || FORBIDDEN.test(value)) return null;
  const clean = value.normalize("NFC").replace(/\r\n?/gu, "\n").trim();
  return Array.from(clean).length > GLOSSARY_NOTE_LIMIT ? null : clean;
}
// Tags are short labels. The same tag in other capitals is one tag, and the first spelling stays.
function tagList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 100) return null;
  const tags = new Map<string, string>();
  for (const item of value) {
    const tag = text(item, GLOSSARY_TAG_LIMITS.length);
    if (tag === null) return null;
    if (tag && !tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  }
  return tags.size > GLOSSARY_TAG_LIMITS.count ? null : [...tags.values()];
}
/** Tags as a person types them, in any script's comma. */
export const splitTags = (typed: string) => typed.split(/[,،、\n]/u).map(tag => tag.trim()).filter(Boolean);

function locale(value: unknown): string | null {
  if (value === undefined || value === null) return NEUTRAL_LOCALE;
  if (typeof value !== "string" || value.length > MAX_LOCALE) return null;
  try {
    // A single string always canonicalizes to exactly one tag; padded or list-like input throws.
    return Intl.getCanonicalLocales(value)[0] ?? null;
  } catch {
    return null;
  }
}

// Identity of an entry for duplicate detection: same term (in the entry's own case rule), locale and context.
const identity = (e: GlossaryEntry) =>
  JSON.stringify([e.caseRule === "exact" ? e.term : e.term.toLowerCase(), e.caseRule === "exact" ? "exact" : "folded", e.locale, e.context === null ? null : e.context.toLowerCase()]);

export function validateGlossaryEntries(input: unknown): GlossaryValidation {
  const entries: GlossaryEntry[] = [];
  const issues: GlossaryIssue[] = [];
  if (!Array.isArray(input)) return { entries, issues: [{ index: -1, code: "invalid-entry" }] };
  const ids = new Set<string>();
  const seen = new Map<string, GlossaryEntry>();

  input.forEach((raw, index) => {
    if (index >= MAX_GLOSSARY_ENTRIES) { if (index === MAX_GLOSSARY_ENTRIES) issues.push({ index, code: "too-many-entries" }); return; }
    const bad = (code: GlossaryIssueCode) => { issues.push({ index, code }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-entry"); return; }
    const r = raw as Partial<GlossaryEntryInput>;
    const before = issues.length;
    const id = typeof r.id === "string" && ID.test(r.id) ? r.id : null;
    if (!id) bad("invalid-id"); else if (ids.has(id)) bad("duplicate-id");
    const term = text(r.term, MAX_TERM);
    if (!term) bad("invalid-term");
    const translation = text(r.translation, MAX_TRANSLATION);
    if (!translation) bad("invalid-translation");
    const loc = locale(r.locale);
    if (!loc) bad("invalid-locale");
    const context = r.context === undefined || r.context === null ? null : text(r.context, MAX_CONTEXT);
    if (r.context !== undefined && r.context !== null && !context) bad("invalid-context");
    const caseRule = r.caseRule === undefined ? "ignore" : r.caseRule;
    if (typeof caseRule !== "string" || !caseRules.has(caseRule)) bad("invalid-case-rule");
    const note = noteText(r.note), tags = tagList(r.tags);
    if (note === null) bad("invalid-note");
    if (tags === null) bad("invalid-tags");
    if (issues.length > before) return;

    const entry: GlossaryEntry = { id: id!, term: term!, translation: translation!, locale: loc!, context, caseRule: caseRule as GlossaryCaseRule, ...(note ? { note } : {}), ...(tags?.length ? { tags } : {}) };
    const existing = seen.get(identity(entry));
    if (existing) { bad(existing.translation === entry.translation ? "duplicate-entry" : "conflicting-entry"); return; }
    seen.set(identity(entry), entry); ids.add(entry.id); entries.push(entry);
  });
  return { entries, issues };
}
