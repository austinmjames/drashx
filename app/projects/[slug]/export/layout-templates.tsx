"use client";
import { Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import type { ExportOptions } from "@/lib/project-export-options";
import { applyLayout, layoutSettings, type LayoutTemplate, type ProjectDocument } from "@/lib/project-tools";
import { saveDocument } from "../tools/actions";

const sorted = (settings: object) => JSON.stringify(Object.entries(settings).filter(([, value]) => value !== undefined).sort(([a], [b]) => a < b ? -1 : 1));
/** Named page designs shared by the project (#199). Choosing one never touches books, titles or credits. */
export function LayoutTemplates({ project, initial, values, onApply }: { project: number; initial: ProjectDocument<LayoutTemplate> | null; values: ExportOptions; onApply: (next: ExportOptions) => void }) {
  const [saved, setSaved] = useState(initial), [name, setName] = useState<string | null>(null), [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation(), opener = useRef<HTMLButtonElement>(null);
  if (!saved) return <StatusNotice tone="error">Layout templates could not be loaded. Reload the page to use them.</StatusNotice>;
  const now = sorted(layoutSettings(values)), current = saved.body.find(template => sorted(template.settings) === now);
  if (!saved.canEdit && !saved.body.length) return null;
  async function store(body: LayoutTemplate[], done: string) {
    if (!saved) return;
    setPending(true); setError("");
    const result = await saveDocument(project, "layouts", "", saved.revision, body).catch(() => ({ error: "The template was not saved. Try again." } as { error: string; revision?: number; body?: unknown[] }));
    setPending(false);
    if (result.error || !result.revision) { setError(result.error ?? "The template was not saved. Try again."); return; }
    setSaved({ ...saved, revision: result.revision, body: result.body as LayoutTemplate[] });
    setName(null); showActionToast(done);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }
  const create = () => { if (name?.trim()) void store([...saved.body, { id: crypto.randomUUID(), name, settings: layoutSettings(values) }], "Layout template saved."); };
  return <div className="grid min-w-0 gap-2">
    {confirmationDialog}
    <div className="flex min-w-0 flex-wrap items-end gap-2">
      {saved.body.length > 0 && <div className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium"><span>Layout template</span>
        <SelectMenu fullWidth label="Layout template" value={current?.id ?? "custom"} disabled={pending}
          options={[...(current ? [] : [{ value: "custom", label: "Custom layout" }]), ...saved.body.map(template => ({ value: template.id, label: template.name }))]}
          onChange={id => { const chosen = saved.body.find(template => template.id === id); if (chosen) onApply(applyLayout(values, chosen.settings)); }} /></div>}
      {saved.canEdit && current && <button type="button" className={actionButtonClass("quiet", true)} aria-label={`Delete template ${current.name}`} title="Delete template" disabled={pending}
        onClick={async () => { if (await confirm({ title: "Delete this template?", description: `“${current.name}” is removed for everyone in the project. Your current layout stays as it is.`, action: "Delete template", destructive: true })) await store(saved.body.filter(template => template !== current), "Layout template deleted."); }}><Trash2 aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>}
      {saved.canEdit && !current && name === null && <button ref={opener} type="button" className={actionButtonClass("tonal")} disabled={pending} onClick={() => { setError(""); setName(""); }}><Save aria-hidden="true" className="size-4" strokeWidth={1.5} />Save as template</button>}
    </div>
    {name !== null && !current && <div className="flex min-w-0 flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm font-medium">Template name<input autoFocus dir="auto" maxLength={80} value={name} onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); create(); } }}
        className="min-h-11 w-full min-w-0 rounded-lg border border-border-control bg-surface px-3 py-2 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" /></label>
      <button type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={() => { setName(null); setError(""); }}>Cancel</button>
      <button type="button" className={actionButtonClass("tonal")} disabled={pending || !name.trim()} aria-busy={pending} onClick={create}>{pending ? "Saving…" : "Save template"}</button>
    </div>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}
