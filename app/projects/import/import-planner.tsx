"use client";

import { ArrowDown, ArrowUp, FolderPlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectFromMyWork, deleteSavedWork, previewWorkImport } from "@/app/actions/work-import";
import { actionButtonClass } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { Field, inputClass } from "@/app/components/form-field";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { currentChoices, moveSource, WORK_KINDS, workSummary, type ImportPreview, type ImportSource, type WorkKind } from "@/lib/work-import";

const kindLabels: Record<WorkKind, string> = { commentary: "Commentary", translation: "Translations", article: "Articles" };
const check = "size-5 shrink-0 accent-md-primary";

export function ImportPlanner({ sources }: { sources: ImportSource[] }) {
  const router = useRouter(), { confirm, confirmationDialog } = useActionConfirmation();
  const [title, setTitle] = useState(""), [order, setOrder] = useState(() => sources.map(s => s.source)), [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  const [kinds, setKinds] = useState<ReadonlySet<WorkKind>>(() => new Set(WORK_KINDS)), [picked, setPicked] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ request: string; preview?: ImportPreview; error?: string }>({ request: "" });
  const [error, setError] = useState(""), [round, setRound] = useState(0), [announcement, setAnnouncement] = useState(""), [pending, start] = useTransition();
  const byId = new Map(sources.map(s => [s.source, s])), rows = [...order.filter(id => byId.has(id)), ...sources.map(s => s.source).filter(id => !order.includes(id))];
  const selected = rows.filter(id => chosen.has(id)), selectedKinds = WORK_KINDS.filter(kind => kinds.has(kind));
  const request = selected.length && selectedKinds.length ? JSON.stringify([selected, selectedKinds, round]) : "";
  const preview = result.request === request ? result.preview : undefined, previewError = result.request === request ? result.error : undefined;
  const latest = useRef(request);
  useEffect(() => {
    latest.current = request;
    if (!request) return;
    const [ids, wanted] = JSON.parse(request) as [string[], string[]];
    const timer = setTimeout(() => { previewWorkImport(ids, wanted).catch(() => ({ error: "The preview could not be loaded.", preview: undefined })).then(next => { if (latest.current === request) setResult({ request, ...next }); }); }, 250);
    return () => clearTimeout(timer);
  }, [request]);
  const toggle = <T,>(set: ReadonlySet<T>, value: T) => { const next = new Set(set); if (!next.delete(value)) next.add(value); return next; };
  const total = preview ? WORK_KINDS.reduce((sum, kind) => sum + preview[kind], 0) : 0;
  function move(id: string, by: -1 | 1) { const next = moveSource(rows, id, by); setOrder(next); setAnnouncement(`${byId.get(id)?.title} is now number ${next.indexOf(id) + 1}.`); }
  function create() {
    if (!preview || !total || pending) return;
    if (!title.trim()) { setError("Enter a project name."); return; }
    setError("");
    start(async () => {
      const answer = await createProjectFromMyWork(title, selected, selectedKinds, currentChoices(preview, picked), preview).catch(() => ({ error: "The project was not created. Try again.", slug: undefined, changed: false }));
      if (answer.slug) { router.push(`/projects/${answer.slug}?created=1`); return; }
      setError(answer.error ?? "The project was not created. Try again.");
      if (answer.changed) setRound(value => value + 1);
    });
  }
  return <form className="grid min-w-0 gap-5" onSubmit={event => { event.preventDefault(); create(); }}>
    <Field label="Project name"><input value={title} maxLength={200} onChange={event => setTitle(event.target.value)} className={inputClass} /></Field>
    <fieldset className="grid min-w-0 gap-1"><legend className="mb-1 text-sm font-medium">Copy from</legend>
      <ol className="divide-y divide-border-subtle">{rows.map((id, index) => { const source = byId.get(id)!; return <li key={id} className="flex min-w-0 items-center gap-1 py-1">
        <label className="flex min-h-14 min-w-0 flex-1 items-center gap-3"><input type="checkbox" checked={chosen.has(id)} onChange={() => setChosen(toggle(chosen, id))} className={check} />
          <span className="grid min-w-0"><span dir="auto" className="text-sm font-medium wrap-anywhere">{source.title}</span><span className="text-xs text-fg-secondary">{source.savedAt && "Project you left · "}{workSummary(source)}</span></span></label>
        {rows.length > 1 && <><button type="button" aria-label={`Move ${source.title} up`} title="Move up" disabled={!index} onClick={() => move(id, -1)} className={actionButtonClass("quiet", true)}><ArrowUp className="size-5" aria-hidden="true" /></button>
          <button type="button" aria-label={`Move ${source.title} down`} title="Move down" disabled={index === rows.length - 1} onClick={() => move(id, 1)} className={actionButtonClass("quiet", true)}><ArrowDown className="size-5" aria-hidden="true" /></button></>}
        {source.savedAt && <button type="button" aria-label={`Delete saved copy of ${source.title}`} title="Delete saved copy" className={actionButtonClass("quiet", true)} onClick={async event => {
          if (!await confirm({ title: `Delete your saved copy of ${source.title}?`, description: "This cannot be undone. You are no longer in that project.", action: "Delete saved copy", destructive: true }, event.currentTarget)) return;
          const answer = await deleteSavedWork(id).catch(() => ({ error: "The saved copy was not deleted.", ok: undefined }));
          if (answer.ok) { setChosen(new Set([...chosen].filter(item => item !== id))); showActionToast("Saved copy deleted."); router.refresh(); } else setError(answer.error ?? "The saved copy was not deleted.");
        }}><Trash2 className="size-5" aria-hidden="true" /></button>}
      </li>; })}</ol>
      <p role="status" className="sr-only">{announcement}</p>
    </fieldset>
    <fieldset className="flex min-w-0 flex-wrap gap-x-6"><legend className="text-sm font-medium">Include</legend>
      {WORK_KINDS.map(kind => <label key={kind} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={kinds.has(kind)} onChange={() => setKinds(toggle(kinds, kind))} className={check} />{kindLabels[kind]}</label>)}
    </fieldset>
    {request && (previewError ? <StatusNotice tone="error">{previewError}</StatusNotice> : !preview ? <Skeleton className="h-11 w-full" /> : <section aria-label="Preview" className="grid min-w-0 gap-2">
      <p role="status" className="text-sm font-medium">{workSummary(preview, selectedKinds)}</p>
      {preview.shared > 0 && <p className="text-sm text-fg-secondary">{preview.shared.toLocaleString("en")} {preview.shared === 1 ? "item" : "items"} also edited by someone else {preview.shared === 1 ? "is" : "are"} left out.</p>}
      {preview.conflicts > 0 && <details className="min-w-0 rounded-2xl border border-border-subtle"><summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring">{preview.conflicts.toLocaleString("en")} {preview.conflicts === 1 ? "verse is" : "verses are"} worded differently. The higher project is used.</summary>
        <div className="dx-scroll grid max-h-96 min-w-0 gap-4 overflow-y-auto px-4 pb-4">{preview.choices.map(choice => <fieldset key={choice.key} className="grid min-w-0 gap-1"><legend className="text-sm font-medium">{choice.label}</legend>
          {choice.options.map((option, index) => <label key={option.source} className="flex min-h-11 min-w-0 items-start gap-3 py-2 text-sm"><input type="radio" name={choice.key} checked={(choice.options.some(o => o.source === picked[choice.key]) ? picked[choice.key] : choice.options[0].source) === option.source} onChange={() => setPicked({ ...picked, [choice.key]: option.source })} className={check} />
            <span className="grid min-w-0"><span dir="auto" className="wrap-anywhere">{option.body}</span><span className="text-xs text-fg-secondary">{byId.get(option.source)?.title}{index === 0 && " · used by default"}</span></span></label>)}</fieldset>)}
          {preview.conflicts > preview.choices.length && <p className="text-sm text-fg-secondary">Showing the first {preview.choices.length}.</p>}</div></details>}
    </section>)}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <div className="grid gap-2"><button type="submit" disabled={!total || pending} aria-busy={pending || undefined} className={`${actionButtonClass("primary")} w-fit`}><FolderPlus className="size-4" aria-hidden="true" />{pending ? "Creating project…" : "Create project"}</button>
      <p className="text-xs text-fg-secondary">The new project is private. The projects you copy from do not change.</p></div>
    {confirmationDialog}
  </form>;
}
