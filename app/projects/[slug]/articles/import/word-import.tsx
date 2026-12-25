"use client";
import Link from "next/link";
import { CircleCheck, Eye, FileUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { Field, inputClass } from "@/app/components/form-field";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";
import { Switch } from "@/app/components/switch";
import { FootnoteText } from "@/app/components/footnote-text";
import { introFootnotes } from "@/lib/chapter-intro-document";
import type { mainHeadings, wordArticles, WordArticle, WordManuscript } from "@/lib/word-import";
import { ArticleProse } from "../../commentary/[book]/[chapter]/introductions/article-prose";

type Reader = { mainHeadings: typeof mainHeadings; wordArticles: typeof wordArticles };
type Loaded = { manuscript: WordManuscript; fileName: string; reader: Reader };
type Props = { limit: number; titles: string[]; articlesHref: string; save: (input: FormData) => Promise<{ href?: string; error?: string }> };
const count = (value: number, one: string) => `${value.toLocaleString("en-US")} ${one}${value === 1 ? "" : "s"}`;

/** Reads a .docx on this device, shows what it holds, then saves the chosen articles one at a time (#167). */
export function WordImport({ limit, titles, articlesHref, save }: Props) {
  const router = useRouter(), latest = useRef(0), problem = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null), [split, setSplit] = useState(true), [reading, setReading] = useState(false), [error, setError] = useState(""), [preview, setPreview] = useState<WordArticle | null>(null);
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set()), [saved, setSaved] = useState<ReadonlySet<number>>(new Set()), [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  const articles = useMemo(() => loaded ? loaded.reader.wordArticles(loaded.manuscript, { split, fileName: loaded.fileName, limit }) : [], [loaded, split, limit]);
  const headings = loaded ? loaded.reader.mainHeadings(loaded.manuscript).count : 0, existing = useMemo(() => new Set(titles), [titles]);
  const chosen = articles.flatMap((article, index) => article.problem || skipped.has(index) || saved.has(index) ? [] : [index]);
  const hiddenTitle = loaded && split && articles.length > 0 && loaded.manuscript.title && !articles.some(article => article.title === loaded.manuscript.title) ? loaded.manuscript.title : "";

  useEffect(() => {
    if (!saving) return;
    const stay = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [saving]);

  async function choose(file: File | undefined) {
    const turn = ++latest.current;
    setLoaded(null); setError(""); setSkipped(new Set()); setSaved(new Set()); setSplit(true);
    if (!file) { setReading(false); return; }
    setReading(true);
    try {
      const reader = await import("@/lib/word-import");
      // Checked before reading, so a huge file is never loaded into memory.
      const result = file.size > reader.WORD_FILE_BYTES ? await reader.readWordManuscript(new Uint8Array(reader.WORD_FILE_BYTES + 1)) : await reader.readWordManuscript(new Uint8Array(await file.arrayBuffer()));
      if (turn !== latest.current) return;
      if (result.error !== undefined) setError(result.error);
      else if (!result.manuscript.blocks.length) setError("This file has no text to import.");
      else { setSplit(reader.mainHeadings(result.manuscript).count > 1); setLoaded({ manuscript: result.manuscript, fileName: file.name, reader }); }
    } catch { if (turn === latest.current) setError("This file could not be read. Try again."); }
    finally { if (turn === latest.current) setReading(false); }
  }
  async function add() {
    if (saving || !chosen.length) return;
    setError("");
    const done = new Set(saved);
    let failed = "";
    for (const [at, index] of chosen.entries()) {
      setSaving({ done: at, total: chosen.length });
      const article = articles[index], form = new FormData();
      form.set("title", article.title); form.set("document", JSON.stringify(article.document));
      const result = await save(form).catch(() => null);
      if (!result) { failed = `The connection was lost while adding “${article.title}”. Check your articles before adding it again.`; setSkipped(now => new Set(now).add(index)); break; }
      if (!result.href) { failed = `“${article.title}” was not added. ${(result.error ?? "Try again.").replace(" Your draft is still here.", "")}`; break; }
      done.add(index); setSaved(new Set(done));
    }
    setSaving(null);
    if (failed) { setError(failed); requestAnimationFrame(() => problem.current?.scrollIntoView({ block: "nearest" })); return; }
    showActionToast(`${count(done.size, "article")} added.`);
    router.push(articlesHref); router.refresh();
  }
  const row = (article: WordArticle, index: number) => {
    const added = saved.has(index), blocked = Boolean(article.problem) || added;
    return <li key={index} className="grid min-w-0 py-1">
      <div className="flex min-w-0 items-center gap-1">
        <label className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 ${blocked ? "" : "cursor-pointer"}`}>
          {added ? <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-status-confirm" /> : <input type="checkbox" checked={!blocked && !skipped.has(index)} disabled={blocked || Boolean(saving)} className="size-5 shrink-0 accent-md-primary"
            onChange={() => setSkipped(now => { const next = new Set(now); if (!next.delete(index)) next.add(index); return next; })} />}
          <span className="grid min-w-0"><span dir="auto" className="text-sm font-medium wrap-anywhere">{article.title}</span>
            <span className={`text-xs ${article.problem ? "text-status-error" : "text-fg-secondary"}`}>{added ? "Added" : article.problem ?? [count(article.count, "character"), article.footnotes && count(article.footnotes, "footnote"), existing.has(article.title) && "you already have an article with this title"].filter(Boolean).join(" · ")}</span></span>
        </label>
        <button type="button" className={actionButtonClass("quiet", true)} aria-label={`Preview ${article.title}`} title="Preview" aria-haspopup="dialog" onClick={() => setPreview(article)}><Eye aria-hidden="true" className="size-5" /></button>
      </div>
    </li>;
  };
  return <form className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4" onSubmit={event => { event.preventDefault(); void add(); }}>
    <Field label="Word file" helpId="word-file-help" help="A .docx file. It is read on this device. Only the articles you add are saved."><input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-describedby="word-file-help" disabled={Boolean(saving)}
      className={`${inputClass} w-full file:me-2 file:rounded-full file:border-0 file:bg-md-secondary-container file:px-3 file:py-2 file:text-md-on-secondary-container`} onChange={event => void choose(event.target.files?.[0])} /></Field>
    <p role="status" className={reading || saving ? "text-sm text-fg-secondary" : "sr-only"}>{reading ? "Reading the file…" : saving ? `Adding ${saving.done + 1} of ${saving.total}…` : loaded ? `${count(articles.length, "article")} found.` : ""}</p>
    {loaded && <>
      {headings > 0 && <Switch label="One article for each main heading" checked={split} disabled={Boolean(saving) || saved.size > 0} onChange={next => { setSplit(next); setSkipped(new Set()); }} />}
      {(loaded.manuscript.notes.length > 0 || hiddenTitle) && <StatusNotice tone="warning"><ul className="grid gap-1">{loaded.manuscript.notes.map(note => <li key={note}>{note}</li>)}{hiddenTitle && <li>The title “<bdi>{hiddenTitle}</bdi>” is not added as an article.</li>}</ul></StatusNotice>}
      <fieldset className="min-w-0"><legend className="mb-1 text-sm font-medium">Articles</legend><ul className="min-w-0 divide-y divide-border-subtle">{articles.map(row)}</ul></fieldset>
    </>}
    {error && <div ref={problem}><StatusNotice tone="error">{error}</StatusNotice></div>}
    {loaded && <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={!chosen.length || Boolean(saving)} aria-busy={Boolean(saving) || undefined} className={actionButtonClass("primary")}><FileUp aria-hidden="true" className="size-4" />{chosen.length ? `Add ${count(chosen.length, "article")}` : "Add articles"}</button>
      {saved.size > 0 && !saving && <Link href={articlesHref} className={actionButtonClass("quiet")}>Go to articles</Link>}
    </div>}
    {preview && <ModalDialog title={preview.title} className="md:max-w-2xl" onClose={() => setPreview(null)} footer={<button type="button" className={actionButtonClass("quiet")} onClick={() => setPreview(null)}>Close</button>}>
      <article dir="auto" className="grid min-w-0 gap-3 leading-relaxed wrap-anywhere"><ArticleProse node={preview.document} /></article>
      {preview.footnotes > 0 && <ol className="mt-4 grid gap-2 border-t border-border-subtle pt-3 text-sm">{introFootnotes(preview.document).map(note => <li key={note.number}>{`{${note.number}} `}<FootnoteText body={note.body} /></li>)}</ol>}
    </ModalDialog>}
  </form>;
}
