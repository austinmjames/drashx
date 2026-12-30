"use client";
import { IconAction } from "@/app/components/icon-action";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { inputClass } from "@/app/components/form-field";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import type { ExportOptions } from "@/lib/project-export-options";
import { applyLayout, layoutSettings, type LayoutTemplate, type ProjectDocument } from "@/lib/project-tools";
import { saveDocument } from "../tools/actions";

const sorted = (settings: object) => JSON.stringify(Object.entries(settings).filter(([, value]) => value !== undefined).sort(([a], [b]) => a < b ? -1 : 1));
/** Named page designs shared by the project (#199). Choosing one never touches books, titles or credits. */
export function LayoutTemplates({ project, initial, values, onApply }: { project: number; initial: ProjectDocument<LayoutTemplate> | null; values: ExportOptions; onApply: (next: ExportOptions) => void }) {
  const [saved, setSaved] = useState(initial), [draft, setDraft] = useState<{ id?: string; name: string } | null>(null), [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation(), opener = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(() => initial?.body.find(template => sorted(template.settings) === sorted(layoutSettings(values)))?.id);
  if (!saved) return <StatusNotice tone="error" retry>Layout templates could not be loaded.</StatusNotice>;
  const now = sorted(layoutSettings(values)), current = saved.body.find(template => sorted(template.settings) === now);
  // The template these settings came from, so later changes can be saved back to it.
  const changed = current ? undefined : saved.body.find(template => template.id === chosen);
  // A rename belongs to the template in use, and a new name to an unsaved layout.
  const editing = draft && (draft.id ? current?.id === draft.id : !current) ? draft : null;
  if (!saved.canEdit && !saved.body.length) return null;
  async function store(body: LayoutTemplate[], done: string, revision = saved?.revision ?? 0, undo?: LayoutTemplate[]) {
    if (!saved) return;
    setPending(true); setError("");
    const result = await saveDocument(project, "layouts", "", revision, body).catch(() => ({ error: "The template was not saved. Try again." } as { error: string; revision?: number; body?: unknown[] }));
    setPending(false);
    if (result.error || !result.revision) { setError(result.error ?? "The template was not saved. Try again."); return; }
    setSaved({ ...saved, revision: result.revision, body: result.body as LayoutTemplate[] });
    setDraft(null);
    const next = result.revision;
    showActionToast(done, "success", undo ? { action: { label: "Undo", onClick: () => void store(undo, "Layout template restored.", next) } } : {});
    requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) (opener.current ?? menu.current?.querySelector("button"))?.focus({ preventScroll: true }); });
  }
  function submit() {
    if (!saved || !draft?.name.trim()) return;
    if (draft.id) { void store(saved.body.map(template => template.id === draft.id ? { ...template, name: draft.name } : template), "Layout template renamed."); return; }
    const id = crypto.randomUUID();
    setChosen(id);
    void store([...saved.body, { id, name: draft.name, settings: layoutSettings(values) }], "Layout template saved.");
  }
  const start = (next: { id?: string; name: string }) => { setError(""); setDraft(next); };
  return <div className="grid min-w-0 gap-2">
    {confirmationDialog}
    <div className="flex min-w-0 flex-wrap items-end gap-2">
      {saved.body.length > 0 && <div ref={menu} className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium"><span>Layout template</span>
        <SelectMenu fullWidth label="Layout template" value={current?.id ?? "custom"} disabled={pending}
          options={[...(current ? [] : [{ value: "custom", label: "Custom layout" }]), ...saved.body.map(template => ({ value: template.id, label: template.name }))]}
          onChange={id => { const picked = saved.body.find(template => template.id === id); if (picked) { setChosen(id); setDraft(null); onApply(applyLayout(values, picked.settings)); } }} /></div>}
      {saved.canEdit && current && !editing && <button ref={opener} type="button" className={actionButtonClass("quiet", true)} aria-label={`Rename template ${current.name}`} title="Rename template" disabled={pending} onClick={() => start({ id: current.id, name: current.name })}><Pencil aria-hidden="true" className="size-4" /></button>}
      {saved.canEdit && current && <button type="button" className={actionButtonClass("quiet", true)} aria-label={`Delete template ${current.name}`} title="Delete template" disabled={pending}
        onClick={async () => { if (await confirm({ title: "Delete this template?", description: `“${current.name}” is removed for everyone in the project. Your current layout stays as it is.`, action: "Delete template", destructive: true })) await store(saved.body.filter(template => template !== current), "Layout template deleted."); }}><Trash2 aria-hidden="true" className="size-4" /></button>}
      {saved.canEdit && changed && !editing && <button type="button" className={actionButtonClass("tonal")} disabled={pending} onClick={() => void store(saved.body.map(template => template === changed ? { ...template, settings: layoutSettings(values) } : template), "Layout template updated.", saved.revision, saved.body)}><span className="min-w-0 wrap-anywhere">Update <bdi>{changed.name}</bdi></span></button>}
      {saved.canEdit && !current && !editing && <button ref={opener} type="button" className={actionButtonClass("tonal")} disabled={pending} onClick={() => start({ name: "" })}><Plus aria-hidden="true" className="size-4" />Save as template</button>}
    </div>
    {editing && <div className="flex min-w-0 flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium">Template name<input autoFocus dir="auto" maxLength={80} value={editing.name} onChange={event => setDraft({ ...editing, name: event.target.value })} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
        className={inputClass} /></label>
      <button type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={() => { setDraft(null); setError(""); requestAnimationFrame(() => opener.current?.focus({ preventScroll: true })); }}>Cancel</button>
      <IconAction type="button" variant="tonal" action="save" label={editing.id ? "Save name" : "Save template"} pending={pending} disabled={!editing.name.trim()} onClick={submit} />
    </div>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}
