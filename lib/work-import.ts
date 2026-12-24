// Start a project from your own work (#280). The database decides what is yours; this checks and words its answers.
export const WORK_KINDS = ["commentary", "translation", "article"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];
export type WorkCounts = Record<WorkKind, number>;
export type ImportSource = WorkCounts & { source: string; title: string; savedAt: string | null; shared: number };
export type ImportChoice = { key: string; label: string; options: { source: string; body: string }[] };
export type ImportPreview = WorkCounts & { shared: number; conflicts: number; choices: ImportChoice[] };

const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;
export const isImportSource = (value: unknown): value is string => typeof value === "string" && /^(project|saved):[1-9]\d{0,17}$/.test(value);
export const isWorkKind = (value: unknown): value is WorkKind => WORK_KINDS.includes(value as WorkKind);
const counts = (r: Record<string, unknown>): WorkCounts => ({ commentary: Number(r.commentary), translation: Number(r.translation), article: Number(r.article) });
const counted = (r: Record<string, unknown>) => WORK_KINDS.every(kind => count(r[kind])) && count(r.shared);

/** Null when import is off. Importing needs Pro; the database checks it again each time. */
export function decodeImportAccess(value: unknown): { pro: boolean } | null {
  const r = record(value);
  return r && typeof r.pro === "boolean" ? { pro: r.pro } : null;
}
/** Null when import is off or the answer is not understood. */
export function decodeImportSources(value: unknown): ImportSource[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map(item => { const r = record(item); return r && isImportSource(r.source) && typeof r.title === "string" && (r.savedAt === null || typeof r.savedAt === "string") && counted(r) ? { ...counts(r), source: r.source, title: r.title, savedAt: r.savedAt, shared: Number(r.shared) } : null; });
  return rows.includes(null) ? null : rows as ImportSource[];
}
export function decodeImportPreview(value: unknown): ImportPreview | null {
  const r = record(value);
  if (!r || !counted(r) || !count(r.conflicts) || !Array.isArray(r.choices)) return null;
  const choices = r.choices.map(item => { const c = record(item);
    if (!c || typeof c.key !== "string" || typeof c.label !== "string" || !Array.isArray(c.options)) return null;
    const options = c.options.map(option => { const o = record(option); return o && isImportSource(o.source) && typeof o.body === "string" ? { source: o.source, body: o.body } : null; });
    return options.length < 2 || options.includes(null) ? null : { key: c.key, label: c.label, options: options as ImportChoice["options"] }; });
  return choices.includes(null) ? null : { ...counts(r), shared: Number(r.shared), conflicts: Number(r.conflicts), choices: choices as ImportChoice[] };
}
const names: Record<WorkKind, [string, string]> = { commentary: ["note", "notes"], translation: ["verse translation", "verse translations"], article: ["article", "articles"] };
export function workSummary(work: WorkCounts, kinds: readonly WorkKind[] = WORK_KINDS): string {
  return kinds.filter(kind => work[kind] > 0).map(kind => `${work[kind].toLocaleString("en")} ${names[kind][work[kind] === 1 ? 0 : 1]}`).join(", ") || "Nothing to import";
}
/** Keep only choices that still differ from the first source and still exist, so an old pick is never sent. */
export function currentChoices(preview: ImportPreview, picked: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(preview.choices.flatMap(c => picked[c.key] && picked[c.key] !== c.options[0].source && c.options.some(o => o.source === picked[c.key]) ? [[c.key, picked[c.key]]] : []));
}
export function moveSource(order: readonly string[], source: string, by: -1 | 1): string[] {
  const from = order.indexOf(source), to = from + by;
  if (from < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order]; [next[from], next[to]] = [next[to], next[from]]; return next;
}
