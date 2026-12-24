"use client";
import { Link2, Unlink } from "lucide-react";
import { useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { textDirection, type ProjectDocument, type StoredAlignment } from "@/lib/project-tools";
import type { ToolVerse } from "@/lib/project-tools-server";
import type { AlignmentLinkInput, TokenRange } from "@/lib/token-alignment";
import { saveDocument } from "./actions";

const split = (text: string) => text.split(/\s+/u).filter(Boolean);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((word, i) => word === b[i]);
const covers = (ranges: TokenRange[], i: number) => ranges.some(range => i >= range.start && i <= range.end);
function ranges(picked: ReadonlySet<number>): TokenRange[] {
  const out: TokenRange[] = [];
  for (const i of [...picked].sort((a, b) => a - b)) { const last = out.at(-1); if (last && last.end === i - 1) last.end = i; else out.push({ start: i, end: i }); }
  return out;
}
const words = (tokens: string[], picked: TokenRange[]) => picked.map(range => tokens.slice(range.start, range.end + 1).join(" ")).join(" … ");

export function AlignmentTool({ project, verse, language, initial }: { project: number; verse: Pick<ToolVerse, "osis" | "original" | "translation">; language: string; initial: ProjectDocument<StoredAlignment> }) {
  const source = split(verse.original), target = split(verse.translation), stored = initial.body[0];
  // Links belong to exact words. If either text changed, they are shown as outdated instead of guessed.
  const outdated = Boolean(stored?.links.length) && !(same(stored.source, source) && same(stored.target, target));
  const [saved, setSaved] = useState({ links: outdated ? [] : stored?.links ?? [], revision: initial.revision }), [links, setLinks] = useState<AlignmentLinkInput[]>(saved.links);
  const [picked, setPicked] = useState<{ source: ReadonlySet<number>; target: ReadonlySet<number> }>({ source: new Set(), target: new Set() });
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  if (!source.length || !target.length) return <p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">This verse has no {source.length ? "translation" : "original text"} to match.</p>;
  const changed = links !== saved.links;
  const toggle = (side: "source" | "target", i: number) => setPicked(now => { const next = new Set(now[side]); if (!next.delete(i)) next.add(i); return { ...now, [side]: next }; });
  function link() {
    const made = { source: ranges(picked.source), target: ranges(picked.target) };
    setLinks([...links, { id: `w-${crypto.randomUUID()}`, ...made }].sort((a, b) => a.source[0].start - b.source[0].start));
    setPicked({ source: new Set(), target: new Set() });
  }
  async function save() {
    setPending(true); setError("");
    const result = await saveDocument(project, "alignment", verse.osis, saved.revision, links.length ? [{ source, target, links }] : []).catch(() => ({ error: "Your changes were not saved. Try again." } as { error: string; revision?: number }));
    setPending(false);
    if (result.error || !result.revision) { setError(result.error ?? "Your changes were not saved. Try again."); return; }
    setSaved({ links, revision: result.revision });
    showActionToast("Word links saved.");
  }
  const row = (side: "source" | "target", tokens: string[], label: string, dir: "rtl" | "ltr", lang: string) => <div role="group" aria-label={label} className="grid min-w-0 gap-1">
    <h2 className="text-sm font-medium">{label}</h2>
    <div dir={dir} lang={lang} className={`flex min-w-0 flex-wrap gap-1 rounded-2xl bg-md-surface-container p-2 ${side === "source" ? "font-serif text-xl" : ""}`}>
      {tokens.map((token, i) => {
        const number = links.findIndex(item => covers(item[side], i)) + 1;
        return number || !initial.canEdit ? <span key={i} className="inline-flex min-h-11 max-w-full items-center gap-1 px-2 wrap-anywhere">{token}{number > 0 && <><span className="sr-only">, link </span><sup dir="ltr" className="font-sans text-xs text-fg-secondary">{number}</sup></>}</span> :
          <button key={i} type="button" aria-pressed={picked[side].has(i)} disabled={pending} onClick={() => toggle(side, i)} className="min-h-11 min-w-11 max-w-full rounded-lg border border-border-control bg-surface px-2 wrap-anywhere hover:bg-md-surface-high aria-pressed:border-md-primary aria-pressed:bg-md-primary-container aria-pressed:text-md-on-primary-container focus-visible:outline-2 focus-visible:outline-focus-ring">{token}</button>;
      })}
    </div>
  </div>;
  return <section aria-label="Word links" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    {outdated && <StatusNotice tone="warning">This verse’s text changed after its words were linked, so the old links are hidden. Saving replaces them.</StatusNotice>}
    {row("source", source, "Original", textDirection(language), language)}
    {row("target", target, "Translation", "ltr", "en")}
    {initial.canEdit && <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={actionButtonClass("tonal")} disabled={!picked.source.size || !picked.target.size || pending} onClick={link}><Link2 aria-hidden="true" className="size-4" strokeWidth={1.5} />Link words</button>
      <p className="text-sm text-fg-secondary">Choose one or more words in each text.</p>
    </div>}
    {links.length > 0 && <ol className="min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{links.map((item, i) => <li key={item.id} className="flex min-h-12 min-w-0 items-center gap-2 px-4 py-1">
      <span className="min-w-0 flex-1 wrap-anywhere">{i + 1}. <bdi lang={language} dir={textDirection(language)} className="font-serif text-lg">{words(source, item.source)}</bdi> = <bdi>{words(target, item.target)}</bdi></span>
      {initial.canEdit && <button type="button" className={actionButtonClass("quiet", true)} aria-label={`Remove link ${i + 1}`} title="Remove link" disabled={pending} onClick={() => setLinks(links.filter(other => other !== item))}><Unlink aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>}
    </li>)}</ol>}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    {initial.canEdit && <div className="flex flex-wrap items-center gap-3"><button type="button" className={actionButtonClass("primary")} disabled={!changed || pending} aria-busy={pending} onClick={() => void save()}>{pending ? "Saving…" : "Save links"}</button><p role="status" className="text-sm text-fg-secondary">{changed ? "You have unsaved changes." : ""}</p></div>}
  </section>;
}
