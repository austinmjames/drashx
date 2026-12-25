"use client";
import { Check, ChevronDown, Download, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { inputClass } from "@/app/components/form-field";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { Switch } from "@/app/components/switch";
import { languageDirection, languageName } from "@/lib/language-availability";
import { LANGUAGE_VERSE_LIMIT, offeredLanguages, type BackTranslation, type LanguageVerse, type ProjectLanguages, type SavedVerse } from "@/lib/project-languages";
import type { ToolChapter, ToolVerse } from "@/lib/project-tools-server";
import { addLanguage, removeLanguage, saveLanguageVerse } from "./language-actions";

const ADD = "add";
/** Choose, add or delete a language. The address keeps the choice. */
export function LanguageBar({ project, initial, tag, downloadHref }: { project: number; initial: ProjectLanguages; tag: string | null; downloadHref: string | null }) {
  const router = useRouter(), search = useSearchParams(), [moving, start] = useTransition();
  const [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), [error, setError] = useState(""), [counts, setCounts] = useState<Record<string, number>>({});
  const { confirm, confirmationDialog } = useActionConfirmation();
  const show = (next: string | null) => { const query = new URLSearchParams(search); if (next) query.set("language", next); else query.delete("language"); start(() => { router.replace(`?${query}`, { scroll: false }); router.refresh(); }); };
  const verses = (value: string) => counts[value] ?? initial.languages.find(item => item.tag === value)?.verses ?? 0;
  async function add(value: string) {
    setBusy(true); setError("");
    const result = await addLanguage(project, value).catch(() => ({ error: "This was not saved. Try again." }));
    setBusy(false);
    if (result.error) setError(result.error); else { showActionToast(`${languageName(value)} added.`); setAdding(false); show(value); }
  }
  async function remove(value: string) {
    const count = verses(value), name = languageName(value);
    if (!await confirm({ title: `Delete ${name}?`, description: count ? `${count} translated ${count === 1 ? "verse" : "verses"} and any back-translations will be deleted for everyone in this project.` : "No verses are translated yet.", action: `Delete ${name}`, destructive: true })) return;
    setBusy(true); setError("");
    const result = await removeLanguage(project, value, count).catch(() => ({ error: "The language was not deleted. Try again.", languages: undefined }));
    setBusy(false);
    if (result.languages) setCounts(Object.fromEntries(result.languages.map(item => [item.tag, item.verses])));
    if (result.error) setError(result.error); else { showActionToast(`${name} deleted.`); show(null); }
  }
  async function download(href: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch(href, { cache: "no-store" });
      if (!response.ok) { setError(response.status < 500 ? await response.text() : "The download could not be built. Try again later."); return; }
      const link = document.createElement("a"), address = URL.createObjectURL(await response.blob());
      link.href = address; link.download = /filename="([^"]+)"/u.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "translation.usfm";
      link.click(); setTimeout(() => URL.revokeObjectURL(address), 1000);
    } catch { setError("The download could not be built. Try again later."); } finally { setBusy(false); }
  }
  const offered = offeredLanguages(initial.languages.map(item => item.tag)), waiting = busy || moving;
  return <div className="grid min-w-0 gap-2">
    <div role="group" aria-label="Languages" aria-busy={waiting} className="flex min-w-0 items-center gap-2">
      {tag && !adding && <div className="min-w-0 flex-1 sm:max-w-64"><SelectMenu label="Language" fullWidth value={tag} disabled={waiting} options={[...initial.languages.map(item => ({ value: item.tag, label: languageName(item.tag) })), ...(initial.canManage ? [{ value: ADD, label: "Add language…" }] : [])]} onChange={value => { if (value === ADD) setAdding(true); else show(value); }} /></div>}
      {initial.canManage && (adding || !tag) && <div className="min-w-0 flex-1 sm:max-w-64"><SelectMenu label="Add language" placeholder="Add language" fullWidth value="" disabled={waiting} options={offered} onChange={value => void add(value)} /></div>}
      {adding && tag && <button type="button" className={actionButtonClass("quiet")} onClick={() => setAdding(false)}>Cancel</button>}
      {tag && !adding && <span className="ms-auto flex">
        {downloadHref && <button type="button" disabled={waiting} className={actionButtonClass("quiet", true)} aria-label="Download this book as USFM" title="Download this book as USFM" onClick={() => void download(downloadHref)}><Download aria-hidden="true" className="size-5" /></button>}
        {initial.canManage && <button type="button" disabled={waiting} className={actionButtonClass("quiet", true)} aria-label={`Delete ${languageName(tag)}`} title={`Delete ${languageName(tag)}`} onClick={() => void remove(tag)}><Trash2 aria-hidden="true" className="size-5" /></button>}
      </span>}
    </div>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    {confirmationDialog}
  </div>;
}

type Row = { text: string; saved: string; revision: number; state: "idle" | "saving" | "saved"; error?: string; theirs?: SavedVerse; /** What a saved back-translation was written from. */ from?: string };
/** Saves when you leave a verse or pause typing. Nothing overwrites another person's newer wording. */
function VerseField({ project, tag, verse, stored, source, onCount, onDirty }: { project: number; tag: string; verse: ToolVerse; stored?: LanguageVerse & { source?: string }; /** The wording being put back into English. Leave out to write the translation itself. */ source?: string; onCount: (change: number) => void; onDirty: (id: number, dirty: boolean) => void }) {
  const [row, setRow] = useState<Row>({ text: stored?.body ?? "", saved: stored?.body ?? "", revision: stored?.revision ?? 0, state: "idle", from: stored?.source });
  const latest = useRef(row), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const update = (change: Partial<Row>) => { latest.current = { ...latest.current, ...change }; setRow(latest.current); onDirty(verse.id, latest.current.text.trim() !== latest.current.saved); };
  useEffect(() => () => clearTimeout(timer.current), []);
  async function save(again = false) {
    clearTimeout(timer.current);
    const now = latest.current;
    if (now.state === "saving" || now.theirs || (!again && now.text.trim() === now.saved)) return;
    update({ state: "saving", error: undefined });
    const sent = now.text, result = await saveLanguageVerse(project, tag, verse.id, now.revision, sent, source).catch(() => ({ error: "This was not saved. Try again.", saved: undefined }));
    if (!result.saved) { update({ state: "idle", error: result.error }); return; }
    if (result.saved.changed) { update({ state: "idle", theirs: result.saved }); return; }
    if (Boolean(result.saved.body) !== Boolean(now.saved)) onCount(result.saved.body ? 1 : -1);
    update({ state: "saved", saved: sent.trim(), revision: result.saved.revision, from: source });
    // Typing that continued while the save was on its way.
    if (latest.current.text !== sent) timer.current = setTimeout(() => void save(), 800);
  }
  const settle = (keepMine: boolean) => {
    const theirs = latest.current.theirs!;
    if (Boolean(theirs.body) !== Boolean(latest.current.saved)) onCount(theirs.body ? 1 : -1);
    update({ theirs: undefined, saved: theirs.body, revision: theirs.revision, from: theirs.source, ...(keepMine ? {} : { text: theirs.body }) });
    if (keepMine) void save();
  };
  const written = source === undefined ? tag : "en", direction = languageDirection(written);
  return <div className="grid min-w-0 gap-1">
    <textarea aria-label={`${source === undefined ? languageName(tag) : "Back-translation"}, verse ${verse.label}`} lang={written} dir={direction} rows={2} maxLength={LANGUAGE_VERSE_LIMIT} value={row.text} className={`${inputClass} field-sizing-content w-full resize-none leading-relaxed`}
      onChange={event => { update({ text: event.target.value, state: latest.current.state === "saving" ? "saving" : "idle", error: undefined }); clearTimeout(timer.current); timer.current = setTimeout(() => void save(), 1500); }} onBlur={() => void save()} />
    <span role="status" className="flex min-h-4 items-center gap-1 text-xs text-fg-secondary">{row.state === "saving" ? "Saving…" : row.state === "saved" && row.text.trim() === row.saved ? <><Check aria-hidden="true" className="size-3.5" />Saved</> : ""}</span>
    {source !== undefined && row.saved && row.from !== undefined && row.from !== source && !row.theirs && <ChangedNotice from={row.from} tag={tag} onConfirm={() => void save(true)} busy={row.state === "saving"} />}
    {row.error && <StatusNotice tone="error" retry={() => void save(true)}>{row.error}</StatusNotice>}
    {row.theirs && <StatusNotice tone="warning"><span className="grid gap-1"><span>{row.theirs.body ? "Someone else changed this verse:" : "Someone else cleared this verse."}</span>
      {row.theirs.body && <bdi lang={written} dir={direction} className="block whitespace-pre-wrap wrap-anywhere">{row.theirs.body}</bdi>}
      <span className="flex flex-wrap gap-2"><button type="button" className={actionButtonClass("tonal")} onClick={() => settle(false)}>Use theirs</button><button type="button" className={actionButtonClass("quiet")} onClick={() => settle(true)}>Keep mine</button></span></span></StatusNotice>}
  </div>;
}

function useUnsavedWarning() {
  const unsaved = useRef(new Set<number>());
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (unsaved.current.size) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return (id: number, dirty: boolean) => { if (dirty) unsaved.current.add(id); else unsaved.current.delete(id); };
}
/** The original and the project's English. */
function SourceText({ verse, language }: { verse: ToolVerse; language: string }) {
  return <div className="grid min-w-0 content-start gap-1">
    {verse.original && <p lang={language} dir={language === "grc" ? "ltr" : "rtl"} className={`${language === "grc" ? "scripture-grc" : "scripture-he"} wrap-anywhere`}>{verse.original}</p>}
    <p lang="en" className="text-sm text-fg-secondary whitespace-pre-wrap wrap-anywhere">{verse.translation.replace(/\{\{fn:\d+\}\}/gu, "")}</p>
  </div>;
}
const verseList = "min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-3", verseRow = "grid min-w-0 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2 py-3", verseColumns = "grid min-w-0 gap-2 md:grid-cols-2 md:gap-4";

function ChangedNotice({ from, tag, onConfirm, busy }: { from: string; tag: string; onConfirm?: () => void; busy?: boolean }) {
  return <StatusNotice tone="warning"><span className="grid gap-1"><span>The translation changed after this was written. It was:</span><bdi lang={tag} dir={languageDirection(tag)} className="block whitespace-pre-wrap wrap-anywhere">{from}</bdi>
    {onConfirm && <span><button type="button" disabled={busy} className={actionButtonClass("tonal")} onClick={onConfirm}>Still correct</button></span>}</span></StatusNotice>;
}
/** Translate a chapter, or write what the translation says back in English to check it. */
export function LanguageChapter({ project, tag, chapter, stored, back, canTranslate, checking }: { project: number; tag: string; chapter: ToolChapter; stored: LanguageVerse[]; back: BackTranslation[] | null; canTranslate: boolean; checking: boolean }) {
  const router = useRouter(), search = useSearchParams(), [moving, start] = useTransition();
  const show = (on: boolean) => { const query = new URLSearchParams(search); if (on) query.set("view", "back"); else query.delete("view"); start(() => { router.replace(`?${query}`, { scroll: false }); router.refresh(); }); };
  return <section aria-label={languageName(tag)} aria-busy={moving} className="grid min-w-0 gap-2">
    {back && <div className="w-fit"><Switch label="Back-translate" checked={checking} disabled={moving} onChange={show} /></div>}
    {checking && back ? <BackTranslations project={project} tag={tag} chapter={chapter} stored={stored} back={back} canTranslate={canTranslate} /> : <Translations project={project} tag={tag} chapter={chapter} stored={stored} canTranslate={canTranslate} />}
  </section>;
}

function Translations({ project, tag, chapter, stored, canTranslate }: { project: number; tag: string; chapter: ToolChapter; stored: LanguageVerse[]; canTranslate: boolean }) {
  const [done, setDone] = useState(stored.length), onDirty = useUnsavedWarning(), byVerse = new Map(stored.map(item => [item.verseId, item])), total = chapter.verses.length;
  return <>
    <p role="status" className="text-sm text-fg-secondary">{done} of {total} {total === 1 ? "verse" : "verses"} translated</p>
    <ol className={verseList}>{chapter.verses.map(verse => <li key={verse.id} className={verseRow}>
      <span className="pt-1 text-xs text-fg-secondary">{verse.label}</span>
      <div className={verseColumns}>
        <SourceText verse={verse} language={chapter.language} />
        {canTranslate ? <VerseField project={project} tag={tag} verse={verse} stored={byVerse.get(verse.id)} onCount={change => setDone(value => value + change)} onDirty={onDirty} />
          : <p lang={tag} dir={languageDirection(tag)} className="whitespace-pre-wrap leading-relaxed wrap-anywhere">{byVerse.get(verse.id)?.body ?? <span lang="en" dir="ltr" className="text-sm text-fg-secondary">Not translated</span>}</p>}
      </div>
    </li>)}</ol>
  </>;
}

/** Only the translation is shown at first, so the English comes from it and not from the original. */
function BackTranslations({ project, tag, chapter, stored, back, canTranslate }: { project: number; tag: string; chapter: ToolChapter; stored: LanguageVerse[]; back: BackTranslation[]; canTranslate: boolean }) {
  const translated = new Map(stored.map(item => [item.verseId, item.body])), byVerse = new Map(back.map(item => [item.verseId, item]));
  const verses = chapter.verses.filter(verse => translated.has(verse.id)), [done, setDone] = useState(verses.filter(verse => byVerse.has(verse.id)).length), onDirty = useUnsavedWarning();
  if (!verses.length) return <p className="text-sm text-fg-secondary">No verses in this chapter are translated yet.</p>;
  return <>
    <p role="status" className="text-sm text-fg-secondary">{done} of {verses.length} translated {verses.length === 1 ? "verse" : "verses"} back-translated</p>
    <ol className={verseList}>{verses.map(verse => { const wording = translated.get(verse.id)!, saved = byVerse.get(verse.id); return <li key={verse.id} className={verseRow}>
      <span className="pt-1 text-xs text-fg-secondary">{verse.label}</span>
      <div className="grid min-w-0 gap-1">
        <div className={verseColumns}>
          <p lang={tag} dir={languageDirection(tag)} className="whitespace-pre-wrap leading-relaxed wrap-anywhere">{wording}</p>
          <div className="grid min-w-0 content-start gap-1">
            {canTranslate ? <VerseField project={project} tag={tag} verse={verse} stored={saved} source={wording} onCount={change => setDone(value => value + change)} onDirty={onDirty} />
              : <><p lang="en" className="whitespace-pre-wrap leading-relaxed wrap-anywhere">{saved?.body ?? <span className="text-sm text-fg-secondary">Not written yet</span>}</p>{saved && saved.source !== wording && <ChangedNotice from={saved.source} tag={tag} />}</>}
          </div>
        </div>
        <details className="group min-w-0"><summary className={`${actionButtonClass("quiet")} -ms-4 w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`} aria-label={`Compare verse ${verse.label} with the original`}>Compare<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" /></summary><SourceText verse={verse} language={chapter.language} /></details>
      </div>
    </li>; })}</ol>
  </>;
}
