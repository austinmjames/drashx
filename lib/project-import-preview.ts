import type { ImportPreview, ImportRow } from "./project-import-csv";
import { projectAccessFor } from "./project-access";
import { parseVerseNumbering } from "./verse-numbering";

/** Only invoke after loading the authenticated actor's membership in the exact target project. */
export function authorizeProjectImport(kind: unknown, numbering: unknown, membership: Parameters<typeof projectAccessFor>[0]) {
  if (!membership || (kind !== "commentary" && kind !== "translation")) return null;
  const scheme = parseVerseNumbering(numbering);
  if (!scheme || !projectAccessFor(membership).allows(kind === "commentary" ? "add_commentary" : "edit_translation")) return null;
  return { kind, numbering: scheme } as const;
}

/** A server-owned snapshot of the exact authorized project. Never accept this shape from a browser. */
export type ImportSnapshot = {
  projectId: number;
  actorId: string;
  commentary: readonly { verseId: number; endVerseId: number | null; title: string; body: string; style: string; sourceId: string | null }[];
  translations: readonly { verseId: number; body: string; edited: boolean; updatedBy: string | null; revision: string; hasFootnotes: boolean }[];
  sourceHistory: readonly { sourceId: string; verseId: number; kind: ImportRow["kind"]; fingerprint: string }[];
};
export type PreviewStatus = "append" | "create_translation" | "duplicate" | "source_conflict" | "translation_conflict" | "protected_translation" | "invalid_batch";
export type PlannedImport = {
  line: number; verseId: number; kind: ImportRow["kind"]; status: PreviewStatus; selected: boolean;
  replacementAvailable: boolean; previousText?: string; revision?: string;
};

/** Exact serialized content, for a future server-side digest/ledger; not an executable payload or a revision token. */
export function projectImportFingerprint(row: ImportRow): string {
  const values=row.kind === "commentary" ? [row.kind,row.verse.id,row.end?.id??null,row.title,row.body,row.style,row.sortOrder] : [row.kind,row.verse.id,row.language,row.body];
  return "["+values.map(value=>JSON.stringify(value)).join(", ")+"]";
}

/** Pure plan only: append/create by default; author-owned translations can be reviewed separately.
 * No mutation, automatic replacement, publication, or acceptance of client-supplied permission data.
 */
export function planProjectImport(preview: ImportPreview, snapshot: ImportSnapshot, fingerprintFor:(row:ImportRow)=>string=projectImportFingerprint): { projectId: number; rows: PlannedImport[]; ready: number; needsReview: number; invalid: number } {
  const bySource = new Map<string, ImportSnapshot["sourceHistory"][number]>();
  const existingTranslations = new Map<number, ImportSnapshot["translations"][number]>();
  const commentary = new Map<number, ImportSnapshot["commentary"][number][]>();
  let invalidSnapshot = !Number.isSafeInteger(snapshot.projectId) || snapshot.projectId < 1 || !snapshot.actorId;
  for(const entry of snapshot.sourceHistory) {
    if(bySource.has(entry.sourceId)) invalidSnapshot = true;
    bySource.set(entry.sourceId,entry);
  }
  for(const translation of snapshot.translations) {
    if(existingTranslations.has(translation.verseId)) invalidSnapshot = true;
    existingTranslations.set(translation.verseId,translation);
  }
  for(const note of snapshot.commentary) {
    const entries=commentary.get(note.verseId)??[];
    entries.push(note);commentary.set(note.verseId,entries);
  }
  const rows: PlannedImport[] = [];
  const seenNotes = new Set<string>();
  const repeatedIds = new Set<string>();
  const fingerprints = new Set<string>();
  for(const row of preview.rows) {
    const base = {line:row.line,verseId:row.verse.id,kind:row.kind,selected:false,replacementAvailable:false};
    const fingerprint = fingerprintFor(row);
    const ownConflict = (target: ImportRow): PlannedImport | null => {
      const saved = existingTranslations.get(target.verse.id);
      return saved?.edited && saved.updatedBy === snapshot.actorId && !saved.hasFootnotes && saved.body !== target.body
        ? {...base,status:"translation_conflict",replacementAvailable:Boolean(saved.revision),previousText:saved.body,revision:saved.revision} : null;
    };
    let plan: PlannedImport;
    // Any validation error requires an explicit corrected/selected batch. Never silently auto-select surviving rows.
    if (invalidSnapshot || preview.errors.length) plan = {...base,status:"invalid_batch"};
    else if (row.sourceId && repeatedIds.has(row.sourceId)) plan = {...base,status:"source_conflict"};
    else if (row.sourceId && bySource.has(row.sourceId)) {
      const prior=bySource.get(row.sourceId)!,sameVerse=prior.verseId===row.verse.id&&prior.kind===row.kind;
      // A corrected file keeps its source IDs: the author's own edit for that verse can still be replaced after review.
      const own=sameVerse&&row.kind==="translation"&&prior.fingerprint!==fingerprint?ownConflict(row):null;
      plan=own??{...base,status:sameVerse&&prior.fingerprint===fingerprint?"duplicate":"source_conflict"};
    } else if (fingerprints.has(fingerprint)) plan = {...base,status:"duplicate"};
    else if (row.kind === "commentary") {
      const key = JSON.stringify([row.verse.id,row.end?.id??null,row.title,row.body,row.style]);
      const existing = commentary.get(row.verse.id)??[];
      const duplicate = seenNotes.has(key)||existing.some(note=>note.endVerseId===(row.end?.id??null)&&note.title===row.title&&note.body===row.body&&note.style===row.style);
      if (duplicate) plan={...base,status:"duplicate"};
      else plan={...base,status:"append",selected:true};
      seenNotes.add(key);
    } else {
      const prior=existingTranslations.get(row.verse.id);
      if(prior?.body===row.body) plan={...base,status:"duplicate"};
      else if(prior?.hasFootnotes || prior?.edited&&prior.updatedBy!==snapshot.actorId) plan={...base,status:"protected_translation"};
      else if(prior?.edited) plan=ownConflict(row)!;
      else if(prior) plan={...base,status:"protected_translation"};
      else plan={...base,status:"create_translation",selected:true};
    }
    if(row.sourceId) repeatedIds.add(row.sourceId);
    fingerprints.add(fingerprint);
    rows.push(plan);
  }
  return {projectId:snapshot.projectId,rows,ready:rows.filter(row=>row.selected).length,needsReview:rows.filter(row=>["source_conflict","translation_conflict","protected_translation"].includes(row.status)).length,invalid:preview.errors.length};
}
