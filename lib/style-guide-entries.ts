// Claude (#188): first slice of the custom translation style guide, a pure entry validator
// and normalizer. It enforces nothing in the editor, edits no text, migrates no data and
// assumes no languages: a language is just a tag, never checked against a list.
//
// What it preserves: `example` and `note` are kept exactly as written (only blank ones are
// dropped), so Hebrew points, cantillation, Greek accents, bidi marks and joiners are never
// reordered or rewritten. `term` and `rendering` keep their characters too; only runs of
// whitespace collapse and the ends are trimmed. Duplicate detection uses a separate key.

export type StyleGuideEntry = {
  // Language tag of `term`, lowercase (for example "he", "grc", "en", "he-latn").
  language: string;
  // The source or style term the rule is about.
  term: string;
  // How the project wants it rendered.
  rendering: string;
  // Optional original-language example, preserved exactly.
  example?: string;
  // Optional free-form note, preserved exactly.
  note?: string;
};

export type StyleGuideIssueCode =
  | "invalid-entry" | "invalid-language" | "blank-term" | "blank-rendering" | "control-characters"
  | "too-long" | "duplicate-term" | "conflicting-term" | "too-many-entries";
export type StyleGuideIssue = { index: number; code: StyleGuideIssueCode; field?: "language" | "term" | "rendering" | "example" | "note" };
export type StyleGuideResult = { entries: StyleGuideEntry[]; issues: StyleGuideIssue[] };

export const STYLE_GUIDE_LIMITS = { term: 200, rendering: 500, example: 2000, note: 2000, entries: 5000 } as const;
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/u;
// C0 (except tab and newline in free text), DEL and C1.
const CONTROL_SHORT = /[\u0000-\u001f\u007f-\u009f]/u;
const CONTROL_FREE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u;
const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;

const collapse = (text: string) => text.replace(/\s+/gu, " ").trim();
// Case-insensitive, canonically equivalent, spacing- and direction-mark-insensitive comparison key.
const termKey = (text: string) => collapse(text).normalize("NFC").replace(BIDI_MARKS, "").toLocaleLowerCase("und");

export function normalizeStyleGuide(input: unknown): StyleGuideResult {
  const issues: StyleGuideIssue[] = [];
  const entries: StyleGuideEntry[] = [];
  if (!Array.isArray(input)) return { entries, issues: [{ index: -1, code: "invalid-entry" }] };
  const seen = new Map<string, { rendering: string }>();

  input.forEach((raw, index) => {
    if (index >= STYLE_GUIDE_LIMITS.entries) {
      if (index === STYLE_GUIDE_LIMITS.entries) issues.push({ index, code: "too-many-entries" });
      return;
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { issues.push({ index, code: "invalid-entry" }); return; }
    const r = raw as Record<string, unknown>;
    const before = issues.length;
    const bad = (code: StyleGuideIssueCode, field?: StyleGuideIssue["field"]) => { issues.push(field ? { index, code, field } : { index, code }); };

    const language = typeof r.language === "string" ? r.language.trim() : "";
    if (!LANGUAGE_TAG.test(language)) bad("invalid-language", "language");

    const short = (field: "term" | "rendering"): string => {
      const value = r[field];
      if (typeof value !== "string") { bad(field === "term" ? "blank-term" : "blank-rendering", field); return ""; }
      if (CONTROL_SHORT.test(value.replace(/\s/gu, " "))) { bad("control-characters", field); return ""; }
      const text = collapse(value);
      if (!text) bad(field === "term" ? "blank-term" : "blank-rendering", field);
      else if (text.length > STYLE_GUIDE_LIMITS[field]) bad("too-long", field);
      return text;
    };
    const term = short("term");
    const rendering = short("rendering");

    // Optional free text: blank means absent; anything else is kept byte for byte.
    const free = (field: "example" | "note"): string | undefined => {
      const value = r[field];
      if (value === undefined || value === null) return undefined;
      if (typeof value !== "string") { bad("invalid-entry", field); return undefined; }
      if (CONTROL_FREE.test(value)) { bad("control-characters", field); return undefined; }
      if (!value.trim()) return undefined;
      if (value.length > STYLE_GUIDE_LIMITS[field]) { bad("too-long", field); return undefined; }
      return value;
    };
    const example = free("example");
    const note = free("note");
    if (issues.length > before) return;

    const lang = language.toLowerCase();
    const key = `${lang}\u0000${termKey(term)}`;
    const first = seen.get(key);
    if (first) {
      bad(termKey(first.rendering) === termKey(rendering) ? "duplicate-term" : "conflicting-term", "term");
      return;
    }
    seen.set(key, { rendering });
    entries.push({ language: lang, term, rendering, ...(example !== undefined ? { example } : {}), ...(note !== undefined ? { note } : {}) });
  });
  return { entries, issues };
}
