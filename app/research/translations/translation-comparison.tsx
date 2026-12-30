"use client";

import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { retryEditionTexts, useEditionTexts } from "@/app/components/edition-texts";
import { inputClass } from "@/app/components/form-field";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import { QuranAttribution } from "@/app/components/quran-section-reader";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { displayHebrew } from "@/lib/hebrew-display";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import type { ReaderChapter, ReaderVerse } from "@/lib/reader-types";
import { scriptureScriptClass } from "@/lib/scripture-display";
import { chapterVersions, comparisonHref, MOST_VERSIONS, pickVersions, toggleVersion, type Version } from "@/lib/translation-comparison";

// Two versions sit side by side from a tablet up; three or four need a desktop. Phones stack each verse.
const columns = {
  two: { row: "md:grid-cols-[2.75rem_repeat(var(--versions),minmax(0,1fr))]", head: "md:grid", name: "md:sr-only", number: "md:row-span-1", gap: "md:col-start-auto" },
  more: { row: "lg:grid-cols-[2.75rem_repeat(var(--versions),minmax(0,1fr))]", head: "lg:grid", name: "lg:sr-only", number: "lg:row-span-1", gap: "lg:col-start-auto" },
};

export function TranslationComparison({ chapter, verse, asked, typed, naming }: { chapter: ReaderChapter | null; verse: number | null; asked: string; typed: string; naming: ReaderNaming }) {
  const versions = chapter ? chapterVersions(chapter) : [];
  const [picked, setPicked] = useState(() => pickVersions(versions, asked));
  const shown = versions.filter(version => picked.includes(version.id)), look = shown.length > 2 ? columns.more : columns.two;
  const label = chapter ? `${readerBookName(naming, chapter.slug, chapter.title)} ${chapter.chapter}` : typed;
  const at = chapter ? `${chapter.slug.replaceAll("-", " ")} ${chapter.chapter}${verse ? `:${verse}` : ""}` : "";
  const list = useRef<HTMLOListElement>(null), first = useRef(true);
  useEffect(() => { if (verse) list.current?.querySelector(`[data-verse="${verse}"]`)?.scrollIntoView({ block: "center" }); }, [verse]);
  useEffect(() => {
    // The address changes only once the reader has changed something.
    if (first.current) { first.current = false; return; }
    if (at) window.history.replaceState(window.history.state, "", comparisonHref(at, picked));
  }, [at, picked]);
  const step = (to: ReaderChapter["next"] | undefined, name: string, Icon: typeof ChevronLeft) => to
    ? <Link href={comparisonHref(`${to.slug.replaceAll("-", " ")} ${to.chapter}`, picked)} prefetch={false} aria-label={name} title={name} className={actionButtonClass("quiet", true)}><Icon aria-hidden="true" className="size-5" /></Link>
    : <span className="size-11 shrink-0" />;

  return <div className="grid min-w-0 gap-3">
    <div className="flex min-w-0 max-w-md items-center gap-1">
      {step(chapter?.prev, "Previous chapter", ChevronLeft)}
      <Form action="/research/translations" role="search" aria-label="Passage" className="min-w-0 flex-1">
        <input name="at" type="text" dir="auto" maxLength={100} autoComplete="off" spellCheck={false} enterKeyHint="go" aria-label="Passage" aria-invalid={!chapter || undefined} defaultValue={label} className={inputClass} />
        <input type="hidden" name="with" value={picked.length ? picked.join(",") : asked} />
      </Form>
      {step(chapter?.next, "Next chapter", ChevronRight)}
    </div>
    {!chapter ? <StatusNotice tone="warning">Enter a passage, such as Genesis 1.</StatusNotice> : <>
      {versions.length > 2 && <div role="group" aria-label={`Versions, up to ${MOST_VERSIONS}`} className="flex min-w-0 flex-wrap gap-x-1">
        {versions.map(version => {
          const on = picked.includes(version.id), stuck = on ? picked.length <= 2 : picked.length >= MOST_VERSIONS;
          return <button key={version.id} type="button" aria-pressed={on} aria-disabled={stuck || undefined} title={version.title} className={`${actionButtonClass(on ? "tonal" : "quiet")} max-w-full aria-disabled:cursor-default`}
            onClick={() => setPicked(current => toggleVersion(versions, current, version.id))}>
            {on && <Check aria-hidden="true" className="size-4 shrink-0" />}<bdi lang={version.fetched ? version.lang : "en"} className="min-w-0 truncate">{version.short}</bdi>
          </button>;
        })}
      </div>}
      {versions.length === 1 && <p className="text-sm text-fg-secondary">The library has one version of this book.</p>}
      {shown.filter(version => version.fetched).map(version => <Failure key={version.id} chapter={chapter} version={version} />)}
      <section aria-label={`${label} compared`} style={{ "--versions": shown.length } as React.CSSProperties} className="min-w-0 rounded-2xl bg-md-surface-container">
        <div aria-hidden="true" className={`sticky top-[var(--site-header-height,5rem)] z-10 hidden gap-x-4 rounded-t-2xl border-b border-border-subtle bg-md-surface-container py-2 pe-4 ${look.head} ${look.row}`}>
          <span />{shown.map(version => <span key={version.id} dir="auto" className="min-w-0 text-start text-sm font-medium wrap-anywhere">{version.title}</span>)}
        </div>
        <ol ref={list} className="divide-y divide-border-subtle">
          {chapter.verses.map(item => <li key={item.osisId} data-verse={item.number} aria-current={verse === item.number || undefined}
            className={`grid min-w-0 scroll-mt-40 grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-3 pe-4 ${look.row} ${verse === item.number ? "bg-md-surface-high" : ""}`}>
            <PublicVerseLink slug={chapter.slug} chapter={chapter.chapter} verse={item.number} className={`grid size-11 place-items-center rounded-full text-xs font-medium text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring ${look.number}`}><span className="sr-only">{label}:</span>{item.number}</PublicVerseLink>
            {shown.map(version => <div key={version.id} className={`col-start-2 grid min-w-0 content-start gap-0.5 ${look.gap}`}>
              <p dir="auto" className={`text-start text-xs font-medium text-fg-secondary wrap-anywhere ${look.name}`}>{version.title}</p>
              <Words chapter={chapter} verse={item} version={version} />
            </div>)}
          </li>)}
        </ol>
      </section>
      {chapter.work === "quran" && <QuranAttribution license="CC BY-SA 4.0 (Corpus Coranicum Cairo 1924 Arabic); CC BY-ND 4.0 (ClearQuran)" notice={chapter.sourceAttribution ?? "Sources and licenses: Corpus Coranicum and ClearQuran."} />}
    </>}
  </div>;
}

function Failure({ chapter, version }: { chapter: ReaderChapter; version: Version }) {
  const number = String(chapter.chapter);
  return useEditionTexts(chapter.slug, number, version.id) === "failed" && <StatusNotice tone="error" retry={() => retryEditionTexts(chapter.slug, number, version.id)}><bdi>{version.title}</bdi> could not be loaded.</StatusNotice>;
}

/** One verse in one version. A verse the edition does not have, or that has no certain place, says so. */
function Words({ chapter, verse, version }: { chapter: ReaderChapter; verse: ReaderVerse; version: Version }) {
  const prefs = useReaderPrefs(), fetched = useEditionTexts(chapter.slug, String(chapter.chapter), version.fetched ? version.id : null);
  if (fetched === "loading") return <Skeleton className="h-12 w-full" />;
  const words = version.id === "original" ? version.lang === "he" ? displayHebrew(verse.original, prefs) : verse.original
    : version.id === "translation" ? verse.translation
    : fetched && typeof fetched === "object" ? Object.hasOwn(fetched, verse.osisId) ? fetched[verse.osisId] : ""
    : fetched === "failed" ? "" : verse.publicTranslationTexts?.[version.id] ?? "";
  if (!words) return <p className="text-sm text-fg-secondary">{fetched === "failed" ? "Not loaded" : "No match in this version"}</p>;
  const look = version.id === "original" ? scriptureScriptClass(chapter.languageCode, chapter.direction) : version.lang === "ar" ? "scripture-ar" : "scripture-en";
  return <p lang={version.lang} dir={version.dir} className={`${look} whitespace-pre-wrap wrap-anywhere`}>{words}</p>;
}
