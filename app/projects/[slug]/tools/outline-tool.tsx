"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { OutlineEditor } from "@/app/components/outline-editor";
import { StatusNotice } from "@/app/components/status-notice";
import type { OutlineEntry, ProjectDocument } from "@/lib/project-tools";
import { saveDocument } from "./actions";

const input = "min-h-11 w-full min-w-0 rounded-lg border border-border-control bg-surface px-3 py-2 text-base text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";

export function OutlineTool({ project, initial }: { project: number; initial: ProjectDocument<OutlineEntry> }) {
  const [saved, setSaved] = useState({ body: initial.body, revision: initial.revision }), [draft, setDraft] = useState(initial.body);
  const [title, setTitle] = useState(""), [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation();
  const changed = draft !== saved.body;
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);
  if (!initial.canEdit) return draft.length ? <ReadOnly nodes={draft} parent={null} /> : <p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">No sections yet.</p>;

  function add() {
    const name = title.replace(/\s+/gu, " ").trim();
    if (!name) return;
    const last = Math.max(-1, ...draft.filter(node => node.parentId === null).map(node => node.sortOrder));
    setDraft([...draft, { id: crypto.randomUUID(), parentId: null, sortOrder: last + 1, title: name }]);
    setTitle("");
  }
  async function remove(node: OutlineEntry) {
    const gone = new Set([node.id]);
    for (let size = 0; size !== gone.size;) { size = gone.size; for (const item of draft) if (item.parentId && gone.has(item.parentId)) gone.add(item.id); }
    const below = gone.size - 1;
    if (await confirm({ title: `Delete “${node.title}”?`, description: below ? `This also deletes the ${below} ${below === 1 ? "section" : "sections"} under it. Your commentary is not affected.` : "Your commentary is not affected.", action: "Delete section", destructive: true })) setDraft(draft.filter(item => !gone.has(item.id)));
  }
  async function save() {
    setPending(true); setError("");
    const result = await saveDocument(project, "outline", "", saved.revision, draft).catch(() => ({ error: "Your changes were not saved. Try again." } as { error: string; revision?: number }));
    setPending(false);
    if (result.error || !result.revision) { setError(result.error ?? "Your changes were not saved. Try again."); return; }
    setSaved({ body: draft, revision: result.revision });
    showActionToast("Outline saved.");
  }
  return <section aria-label="Outline" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    {confirmationDialog}
    <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); add(); }}>
      <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium">New section<input className={input} dir="auto" maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <button className={actionButtonClass("tonal")} disabled={!title.trim()}>Add section</button>
    </form>
    {draft.length > 0 ? <OutlineEditor value={draft} onChange={setDraft} onCancel={() => setDraft(saved.body)} selectedControls={node => renaming?.id === node.id ?
      <form className="flex min-w-0 flex-wrap items-end gap-2 rounded-2xl bg-md-surface-container p-3" onSubmit={event => { event.preventDefault(); const name = renaming.title.replace(/\s+/gu, " ").trim(); if (!name) return; setDraft(draft.map(item => item.id === node.id ? { ...item, title: name } : item)); setRenaming(null); }}>
        <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium">Section title<input autoFocus className={input} dir="auto" maxLength={200} value={renaming.title} onChange={event => setRenaming({ id: node.id, title: event.target.value })} /></label>
        <button type="button" className={actionButtonClass("quiet")} onClick={() => setRenaming(null)}>Cancel</button><button className={actionButtonClass("tonal")}>Rename</button>
      </form> :
      <div className="flex flex-wrap gap-2">
        <button type="button" className={actionButtonClass("tonal")} onClick={() => setRenaming({ id: node.id, title: node.title })}><Pencil aria-hidden="true" className="size-4" strokeWidth={1.5} />Rename section</button>
        <button type="button" className={actionButtonClass("quiet")} onClick={() => void remove(node)}><Trash2 aria-hidden="true" className="size-4" strokeWidth={1.5} />Delete section</button>
      </div>} /> : <p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">No sections yet.</p>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <div className="flex flex-wrap items-center gap-3"><button type="button" className={actionButtonClass("primary")} disabled={!changed || pending} aria-busy={pending} onClick={() => void save()}>{pending ? "Saving…" : "Save outline"}</button>
      <p role="status" className="text-sm text-fg-secondary">{changed ? "You have unsaved changes." : ""}</p></div>
  </section>;
}
function ReadOnly({ nodes, parent }: { nodes: OutlineEntry[]; parent: string | null }) {
  const rows = nodes.filter(node => node.parentId === parent).sort((a, b) => a.sortOrder - b.sortOrder);
  return rows.length ? <ol className={parent ? "ps-4" : ""}>{rows.map(node => <li key={node.id} className="py-1 wrap-anywhere"><span dir="auto">{node.title}</span><ReadOnly nodes={nodes} parent={node.id} /></li>)}</ol> : null;
}
