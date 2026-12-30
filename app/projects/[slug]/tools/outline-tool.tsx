"use client";
import { EmptyState } from "@/app/components/empty-state";
import { IconAction } from "@/app/components/icon-action";
import { inputClass as input } from "@/app/components/form-field";
import { BookOpen, FolderPlus, Link2, Pencil, Trash2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { OutlineEditor } from "@/app/components/outline-editor";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { buildOutline, MAX_OUTLINE_DEPTH } from "@/lib/outline-tree";
import { projectPassageHref } from "@/lib/project-passage";
import type { OutlineEntry, ProjectDocument } from "@/lib/project-tools";
import { saveDocument } from "./actions";
import type { PickerBook } from "./passage-picker";


const tool = (label: string, Icon: LucideIcon, onClick: () => void) => <button type="button" className={`${actionButtonClass("quiet", true)} shrink-0`} aria-label={label} title={label} onClick={onClick}><Icon aria-hidden="true" className="size-5" /></button>;
type Form = { kind: "rename" | "add"; id: string; title: string } | { kind: "chapter"; id: string; book: string; chapter: number };
const clean = (value: string) => value.replace(/\s+/gu, " ").trim();

export function OutlineTool({ project, slug, books, initial }: { project: number; slug: string; books: PickerBook[]; initial: ProjectDocument<OutlineEntry> }) {
  const [saved, setSaved] = useState({ body: initial.body, revision: initial.revision }), [draft, setDraft] = useState(initial.body);
  const [title, setTitle] = useState(""), [form, setForm] = useState<Form | null>(null);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation();
  const changed = draft !== saved.body;
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);
  const label = (node: OutlineEntry) => node.book && node.chapter ? `${books.find(item => item.slug === node.book)?.title ?? node.book} ${node.chapter}` : "";
  const href = (node: OutlineEntry) => projectPassageHref(slug, node.book!, node.chapter!);
  if (!initial.canEdit) return draft.length ? <ReadOnly nodes={draft} parent={null} label={label} href={href} /> : <EmptyState>No sections yet.</EmptyState>;

  const depths = new Map(buildOutline(draft).flat.map(placed => [placed.node.id, placed.depth]));
  function add(text: string, parentId: string | null) {
    const name = clean(text);
    if (!name) return;
    const last = Math.max(-1, ...draft.filter(node => node.parentId === parentId).map(node => node.sortOrder));
    setDraft([...draft, { id: crypto.randomUUID(), parentId, sortOrder: last + 1, title: name }]);
  }
  function submit() {
    if (!form) return;
    if (form.kind === "chapter") setDraft(draft.map(item => item.id === form.id ? { ...item, book: form.book, chapter: form.chapter } : item));
    else if (!clean(form.title)) return;
    else if (form.kind === "add") add(form.title, form.id);
    else setDraft(draft.map(item => item.id === form.id ? { ...item, title: clean(form.title) } : item));
    setForm(null);
  }
  function unlink(id: string) {
    setDraft(draft.map(item => { if (item.id !== id) return item; const next = { ...item }; delete next.book; delete next.chapter; return next; }));
    setForm(null);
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
    <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); add(title, null); setTitle(""); }}>
      <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium">New section<input className={input} dir="auto" maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <button className={actionButtonClass("tonal")} disabled={!title.trim()}>Add section</button>
    </form>
    {draft.length > 0 ? <OutlineEditor value={draft} onChange={setDraft} onCancel={() => setDraft(saved.body)} detail={label} selectedControls={node => form?.id === node.id ?
      <form className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3" onSubmit={event => { event.preventDefault(); submit(); }}>
        {form.kind === "chapter" ? <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
          <SelectMenu fullWidth label="Book" value={form.book} options={books.map(item => ({ value: item.slug, label: item.title }))} onChange={book => setForm({ ...form, book, chapter: 1 })} />
          <SelectMenu fullWidth label="Chapter" value={String(form.chapter)} options={Array.from({ length: books.find(item => item.slug === form.book)?.chapters ?? 1 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={value => setForm({ ...form, chapter: Number(value) })} />
        </div> : <label className="grid min-w-0 gap-1 text-sm font-medium">{form.kind === "add" ? "New section inside" : "Section title"}<input autoFocus className={input} dir="auto" maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>}
        <div className="flex flex-wrap justify-end gap-2">
          {form.kind === "chapter" && node.book && <button type="button" className={`${actionButtonClass("quiet")} me-auto`} onClick={() => unlink(node.id)}>Remove link</button>}
          <button type="button" className={actionButtonClass("quiet")} onClick={() => setForm(null)}>Cancel</button><button className={actionButtonClass("tonal")}>{{ rename: "Rename", add: "Add", chapter: "Link chapter" }[form.kind]}</button>
        </div>
      </form> :
      <div className="flex min-w-0 items-center">
        {/* A full page load asks before leaving unsaved changes. */}
        {node.book && (changed ? <a className={`${actionButtonClass("tonal")} min-w-0`} href={href(node)}><BookOpen aria-hidden="true" className="size-4 shrink-0" /><span className="truncate">{`Open ${label(node)}`}</span></a> : <Link className={`${actionButtonClass("tonal")} min-w-0`} href={href(node)}><BookOpen aria-hidden="true" className="size-4 shrink-0" /><span className="truncate">{`Open ${label(node)}`}</span></Link>)}
        <span className="flex-1" />
        {(depths.get(node.id) ?? 0) + 1 < MAX_OUTLINE_DEPTH && tool("Add inside", FolderPlus, () => setForm({ kind: "add", id: node.id, title: "" }))}
        {books.length > 0 && tool(node.book ? "Change chapter" : "Link chapter", Link2, () => setForm({ kind: "chapter", id: node.id, book: books.some(item => item.slug === node.book) ? node.book! : books[0].slug, chapter: node.chapter ?? 1 }))}
        {tool("Rename", Pencil, () => setForm({ kind: "rename", id: node.id, title: node.title }))}
        {tool("Delete", Trash2, () => void remove(node))}
      </div>} /> : <EmptyState>No sections yet.</EmptyState>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <div className="flex flex-wrap items-center gap-3"><IconAction type="button" action="save" label="Save outline" pending={pending} disabled={!changed} onClick={() => void save()} />
      <p role="status" className="text-sm text-fg-secondary">{changed ? "You have unsaved changes." : ""}</p></div>
  </section>;
}
type ReadOnlyProps = { nodes: OutlineEntry[]; parent: string | null; label: (node: OutlineEntry) => string; href: (node: OutlineEntry) => string };
function ReadOnly({ nodes, parent, label, href }: ReadOnlyProps) {
  const rows = nodes.filter(node => node.parentId === parent).sort((a, b) => a.sortOrder - b.sortOrder);
  return rows.length ? <ol className={parent ? "ps-4" : ""}>{rows.map(node => <li key={node.id} className="py-1 wrap-anywhere">
    <span dir="auto">{node.title}</span>
    {node.book && <Link className={actionButtonClass("quiet")} href={href(node)}><BookOpen aria-hidden="true" className="size-4" />{`Open ${label(node)}`}</Link>}
    <ReadOnly nodes={nodes} parent={node.id} label={label} href={href} />
  </li>)}</ol> : null;
}
