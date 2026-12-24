"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { showActionToast } from "@/app/components/action-toast";
import { actionButtonClass } from "@/app/components/action-button";
import { StatusNotice } from "@/app/components/status-notice";
import { MAX_PREVIEWS, type PreviewChoices } from "@/lib/public-work-publication";

/** The owner picks which published pieces appear as samples. Publishing itself is unchanged. */
export function PreviewPicker({ initial, save }: { initial: PreviewChoices; save: (revision: number, ids: string[]) => Promise<{ ok: true } | { ok: false; error: string }> }) {
  const router = useRouter(), [pending, start] = useTransition(), [error, setError] = useState("");
  const saved = initial.works.filter(work => work.chosen).map(work => work.id), [ids, setIds] = useState(saved);
  const chosen = ids.flatMap(id => initial.works.find(work => work.id === id) ?? []), rest = initial.works.filter(work => !ids.includes(work.id));
  const move = (from: number, to: number) => setIds(list => { const next = [...list]; next.splice(to, 0, ...next.splice(from, 1)); return next; });
  function submit() {
    setError("");
    start(async () => {
      const result = await save(initial.revision, ids).catch(() => ({ ok: false as const, error: "Previews were not saved. Check your connection and try again." }));
      if (!result.ok) return setError(result.error);
      showActionToast("Previews saved"); router.refresh();
    });
  }
  return <section aria-labelledby="preview-picker-title" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
    <div className="grid gap-1"><h2 id="preview-picker-title" className="font-semibold">Preview work</h2><p className="text-sm text-fg-secondary">Choose up to {MAX_PREVIEWS} published pieces to show as sample cards on your public project page.</p></div>
    {!initial.shown && <StatusNotice tone="warning">Samples stay hidden until your public project page is on and shows published work.</StatusNotice>}
    <ul className="grid min-w-0 divide-y divide-border-subtle">{[...chosen, ...rest].map((work, index) => { const on = index < chosen.length, full = !on && ids.length >= MAX_PREVIEWS; return <li key={work.id} className="flex min-w-0 items-center gap-1 py-1">
      <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 has-disabled:cursor-default has-disabled:opacity-45"><input type="checkbox" className="size-5 shrink-0 accent-md-primary" checked={on} disabled={full || pending} onChange={() => setIds(list => on ? list.filter(id => id !== work.id) : [...list, work.id])} />
        <span className="min-w-0"><span dir="auto" className="block font-medium wrap-anywhere">{work.title}</span><span className="text-sm text-fg-secondary wrap-anywhere">{work.reference}</span></span></label>
      {on && chosen.length > 1 && <><button type="button" className={`${actionButtonClass("quiet", true)} disabled:opacity-45`} aria-label={`Move up: ${work.title}`} disabled={index === 0 || pending} onClick={() => move(index, index - 1)}><ArrowUp aria-hidden="true" className="size-4" /></button><button type="button" className={`${actionButtonClass("quiet", true)} disabled:opacity-45`} aria-label={`Move down: ${work.title}`} disabled={index === chosen.length - 1 || pending} onClick={() => move(index, index + 1)}><ArrowDown aria-hidden="true" className="size-4" /></button></>}
    </li>; })}</ul>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <button type="button" className={`${actionButtonClass("primary")} justify-self-start disabled:opacity-45`} disabled={pending || ids.join() === saved.join()} onClick={submit}>{pending ? "Saving…" : "Save previews"}</button>
  </section>;
}
