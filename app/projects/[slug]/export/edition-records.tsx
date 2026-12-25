"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { createEditionSnapshot, editionSnapshotChanges, type EditionField, type EditionSnapshot } from "@/lib/edition-snapshot";
import { KDP_HARDCOVER_TRIMS } from "@/lib/print";
import { EXPORT_FIELDS, type ExportOptions } from "@/lib/project-export-options";
import type { RecordedEdition } from "@/lib/project-tools-server";
import { recordEdition } from "../tools/actions";

const names: Record<EditionField, string> = { title: "Title", subtitle: "Subtitle", author: "Author", translator: "Translator", edition: "Edition", publisher: "Publisher", year: "Year", copyrightHolder: "Copyright holder", isbn: "ISBN", rights: "Rights and acknowledgments" };
type Stored = EditionSnapshot & { details?: { books?: number; trim?: string } };
// Stored records are read defensively: one unreadable record never hides the others.
function read(edition: RecordedEdition): Stored | null {
  const raw = edition.snapshot as Partial<Stored> | null;
  if (!raw || !Array.isArray(raw.metadata)) return null;
  const metadata = Object.fromEntries(raw.metadata.filter(row => Array.isArray(row) && row.length === 2));
  const { snapshot } = createEditionSnapshot({ editionNumber: edition.number, metadata, printable: Object.keys(metadata) });
  return snapshot && { ...snapshot, details: raw.details };
}
/** What was printed on the title and copyright pages of each released edition (#201). */
export function EditionRecords({ project, initial, canRecord, values, onCount }: { project: number; initial: RecordedEdition[]; canRecord: boolean; values: ExportOptions; onCount: (count: number) => void }) {
  const [editions, setEditions] = useState(initial), [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation();
  const next = (editions[0]?.number ?? 0) + 1, printable = EXPORT_FIELDS.filter(field => values.fields[field].trim());
  async function record() {
    if (!await confirm({ title: `Record edition ${next}?`, description: "This keeps the title and copyright details above as a permanent record. It does not publish anything, and it can’t be changed later.", action: `Record edition ${next}` })) return;
    setPending(true); setError("");
    const trim = KDP_HARDCOVER_TRIMS[values.trim];
    const result = await recordEdition(project, next, Object.fromEntries(printable.map(field => [field, values.fields[field]])), printable, { books: values.range === "project" ? values.bookIds.length : 1, trim: `${trim.widthIn} × ${trim.heightIn} in` })
      .catch(() => ({ error: "The edition was not recorded. Try again." } as { error: string; edition?: undefined }));
    setPending(false);
    if (!result.edition) { setError(result.error ?? "The edition was not recorded. Try again."); return; }
    setEditions([result.edition, ...editions]); onCount(editions.length + 1); showActionToast(`Edition ${next} recorded.`);
  }
  const rows = editions.map(edition => ({ edition, snapshot: read(edition) }));
  return <div className="grid min-w-0 gap-3">
    {confirmationDialog}
    <p className="text-sm text-fg-secondary">Record each edition when you release it, so you can see what its title and copyright pages said.</p>
    {editions.length > 0 ? <ul className="min-w-0 divide-y divide-border-subtle">{rows.map(({ edition, snapshot }, i) => {
      const before = rows[i + 1]?.snapshot, changes = snapshot && before ? editionSnapshotChanges(before, snapshot).fields : [];
      return <li key={edition.number} className="grid min-w-0 gap-1 py-2 text-sm wrap-anywhere">
        <p className="font-medium">Edition {edition.number} <time className="font-normal text-fg-secondary" dateTime={edition.createdAt} suppressHydrationWarning>{new Date(edition.createdAt).toLocaleDateString("en", { dateStyle: "medium" })}</time></p>
        {snapshot ? <><dl className="grid gap-0.5">{snapshot.metadata.map(([field, value]) => <div key={field}><dt className="inline text-fg-secondary">{names[field]}: </dt><dd className="inline"><bdi>{value}</bdi></dd></div>)}</dl>
          {snapshot.details?.trim && <p className="text-fg-secondary">{snapshot.details.books} {snapshot.details.books === 1 ? "book" : "books"}, {snapshot.details.trim}</p>}
          {before && <p className="text-fg-secondary">{changes.length ? `Changed from edition ${editions[i + 1].number}: ${changes.map(field => names[field].toLowerCase().replace("isbn", "ISBN")).join(", ")}` : `Same details as edition ${editions[i + 1].number}`}</p>}</> : <p className="text-fg-secondary">This record could not be read.</p>}
      </li>;
    })}</ul> : <p className="text-sm">No editions recorded yet.</p>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    {canRecord ? <button type="button" className={`${actionButtonClass("tonal")} w-fit`} disabled={pending} aria-busy={pending} onClick={() => void record()}><ButtonProgress pending={pending}>{`Record edition ${next}`}</ButtonProgress></button> : <p className="text-sm text-fg-secondary">Project admins can record an edition.</p>}
  </div>;
}
