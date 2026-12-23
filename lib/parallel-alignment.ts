// Claude (#170): pure alignment view-model for parallel translation comparison. It takes rows that
// are already resolved (public translations only) and an explicit mapping from each translation's
// own verse address to canonical verses, and returns one row per canonical verse with one cell per
// translation. No lookups, no routing, no UI; verse text is passed through unchanged.

export type CanonicalKey = `${number}:${number}`;
export type TranslationRow = { address: string; text: string };
export type TranslationInput = {
  id: string;
  label: string;
  rows: TranslationRow[];
  // Own address -> canonical keys. Addresses without an entry map to themselves.
  mapping?: Record<string, string[]>;
};
export type AlignedCell =
  | { status: "present"; segments: { address: string; text: string }[] }
  | { status: "empty"; segments: { address: string; text: string }[] }
  | { status: "absent" };
export type AlignedRow = { key: CanonicalKey; chapter: number; verse: number; cells: Record<string, AlignedCell> };
export type AlignmentIssueCode = "duplicate-translation" | "invalid-translation" | "invalid-address" | "invalid-mapping" | "duplicate-address";
export type AlignmentIssue = { code: AlignmentIssueCode; translationId?: string; address?: string };
export type ParallelAlignment = { columns: { id: string; label: string }[]; rows: AlignedRow[]; issues: AlignmentIssue[] };

const ADDRESS = /^([1-9]\d{0,3}):([1-9]\d{0,3})$/u;

export function parseVerseKey(value: unknown): { chapter: number; verse: number; key: CanonicalKey } | null {
  if (typeof value !== "string") return null;
  const m = ADDRESS.exec(value);
  if (!m) return null;
  return { chapter: Number(m[1]), verse: Number(m[2]), key: `${m[1]}:${m[2]}` as CanonicalKey };
}

export function alignTranslations(translations: unknown, options: { spine?: string[] } = {}): ParallelAlignment {
  const issues: AlignmentIssue[] = [];
  const columns: { id: string; label: string }[] = [];
  const byKey = new Map<CanonicalKey, AlignedRow>();
  const ensure = (parsed: { chapter: number; verse: number; key: CanonicalKey }): AlignedRow => {
    let row = byKey.get(parsed.key);
    if (!row) { row = { key: parsed.key, chapter: parsed.chapter, verse: parsed.verse, cells: {} }; byKey.set(parsed.key, row); }
    return row;
  };
  for (const entry of options.spine ?? []) { const parsed = parseVerseKey(entry); if (parsed) ensure(parsed); }
  if (!Array.isArray(translations)) return { columns, rows: [], issues: [{ code: "invalid-translation" }] };

  const seenIds = new Set<string>();
  const accepted: { id: string; cells: Map<CanonicalKey, { address: string; text: string }[]> }[] = [];
  for (const t of translations as TranslationInput[]) {
    const id = t && typeof t.id === "string" ? t.id : "";
    if (!id || ["__proto__", "constructor", "prototype"].includes(id) || typeof t.label !== "string" || !Array.isArray(t.rows)) { issues.push({ code: "invalid-translation", ...(id ? { translationId: id } : {}) }); continue; }
    if (seenIds.has(id)) { issues.push({ code: "duplicate-translation", translationId: id }); continue; }
    seenIds.add(id);
    columns.push({ id, label: t.label });

    const mapping = t.mapping && typeof t.mapping === "object" ? t.mapping : {};
    const cells = new Map<CanonicalKey, { address: string; text: string }[]>();
    const seenAddresses = new Set<string>();
    for (const row of t.rows) {
      const own = row && typeof row.address === "string" ? parseVerseKey(row.address) : null;
      if (!own || typeof row.text !== "string") { issues.push({ code: "invalid-address", translationId: id }); continue; }
      if (seenAddresses.has(own.key)) { issues.push({ code: "duplicate-address", translationId: id, address: own.key }); continue; }
      seenAddresses.add(own.key);
      const mapped = Object.prototype.hasOwnProperty.call(mapping, own.key) ? mapping[own.key] : [own.key];
      const targets = Array.isArray(mapped) ? mapped.map(parseVerseKey) : [];
      if (targets.length === 0 || targets.some(x => x === null)) { issues.push({ code: "invalid-mapping", translationId: id, address: own.key }); continue; }
      for (const target of new Set(targets.map(x => x!.key))) {
        const parsed = parseVerseKey(target)!;
        ensure(parsed);
        const list = cells.get(parsed.key) ?? [];
        list.push({ address: own.key, text: row.text });
        cells.set(parsed.key, list);
      }
    }
    accepted.push({ id, cells });
  }

  const rows = [...byKey.values()].sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
  for (const row of rows) {
    for (const { id, cells } of accepted) {
      const segments = cells.get(row.key);
      if (!segments) { row.cells[id] = { status: "absent" }; continue; }
      // Segments keep the translation's own verse order.
      segments.sort((a, b) => parseVerseKey(a.address)!.chapter - parseVerseKey(b.address)!.chapter || parseVerseKey(a.address)!.verse - parseVerseKey(b.address)!.verse);
      row.cells[id] = { status: segments.some(s => s.text.trim() !== "") ? "present" : "empty", segments };
    }
  }
  return { columns, rows, issues };
}
