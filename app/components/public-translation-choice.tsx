"use client";

import { ArrowLeftRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {NamedComparisonCell} from "@/lib/named-translation-comparison";
import { retryEditionTexts, useEditionLookup, useEditionTexts } from "./edition-texts";
import { SelectMenu } from "./select-menu";
import { Skeleton } from "./skeleton";
import { FallbackSelects, rankOptions, useTextRanking } from "./text-ranking";
import { useId, type ReactNode } from "react";
import { availableRanking } from "@/lib/text-ranking";
import { publicTranslationText, translationPreferenceKey, type PublicTranslationChoice, type PublicTranslationTexts } from "@/lib/public-translation-choice";

/** The reader's order of editions for this book's category, and a way to change one rank. */
export function usePublicTranslation(book: string, project?: string) {
  return useTextRanking("translation", book, project, translationPreferenceKey(book, project));
}

function EditionText({ language = "en", children }: { language?: string; children: string }) {
  return <p lang={language} dir={language === "ar" ? "rtl" : "ltr"} className={`${language === "ar" ? "scripture-ar" : "scripture-en"} whitespace-pre-wrap wrap-anywhere`}>{children}</p>;
}

export function PublicVerseTranslation({ book, osis, project, alternatives, choices, namedCell, children }: {
  book: string;
  /** The verse, such as Gen.1.1. */
  osis: string;
  project?: string;
  alternatives?: PublicTranslationTexts;
  choices?: PublicTranslationChoice[];
  namedCell?:NamedComparisonCell;
  children: ReactNode;
}) {
  const [ranking] = usePublicTranslation(book, project);
  const chapter = osis.split(".")[1], fetched = useEditionLookup(book, chapter);
  const [first, ...others] = availableRanking(ranking, choices);
  // Down the reader's own order until an edition has this verse. An edition still loading or failed is waited for, not skipped.
  let edition = first, alternate: string | undefined, entry: ReturnType<typeof fetched> | null = null;
  for (const candidate of first ? [first, ...others.filter(item => !item.kind)] : []) {
    edition = candidate;
    entry = candidate.language ? fetched(candidate.slug) : null;
    if (entry === "loading" || entry === "failed") break;
    alternate = entry ? (Object.hasOwn(entry, osis) ? entry[osis] : undefined) : publicTranslationText(alternatives, candidate.slug);
    if (alternate) break;
  }
  const waiting = entry === "loading", failed = entry === "failed";
  useEditionTexts(book, chapter, entry && edition ? edition.slug : null);
  // Nothing had the verse: speak of the first choice.
  if (!alternate && !waiting && !failed) edition = first;
  const missing = edition !== first && first ? <p className="text-xs leading-snug text-fg-secondary">Not available in <bdi>{first.title}</bdi>.</p> : null;
  const retry = edition && <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-full px-1 font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={event => { event.stopPropagation(); retryEditionTexts(book, chapter, edition.slug); }}>Try again</button>;
  if(project&&edition?.kind==="named-base")return <div className="grid min-w-0 gap-2 rounded-xl bg-md-surface-container p-2 md:grid-cols-2" data-translation-comparison role="group" aria-label="Named translation comparison">
    <div className="grid min-w-0 gap-1">
      <p className="text-xs font-medium text-fg-secondary wrap-anywhere" dir="auto">{edition.compactWorkingTitle?<><span aria-hidden="true" title={edition.workingTitle}>{edition.compactWorkingTitle}</span><span className="sr-only">{edition.workingTitle}</span></>:edition.workingTitle} · {namedCell?.status==="edited"?"Edited":namedCell?.status==="unedited"?"Unedited — original shown":"Unavailable"}</p>
      {namedCell?.status==="edited"?children:namedCell?.status==="unedited"?<p lang="en" dir="auto" className="scripture-en whitespace-pre-wrap wrap-anywhere">{namedCell.source}</p>:<p className="text-xs text-fg-secondary">Working translation unavailable for this verse.</p>}
    </div>
    <div className="grid min-w-0 gap-1 border-t border-border-subtle pt-2 md:border-s md:border-t-0 md:ps-2 md:pt-0">
      <p className="text-xs font-medium text-fg-secondary wrap-anywhere">{edition.sourceTitle} · Original · Read-only</p>
      {namedCell?.source!==undefined?<p lang="en" dir="auto" className="scripture-en whitespace-pre-wrap wrap-anywhere">{namedCell.source}</p>:<p className="text-xs text-fg-secondary">Original source unavailable for this verse.</p>}
    </div>
    {namedCell?.status==="edited"&&namedCell.difference&&<p className="text-xs text-fg-secondary md:col-span-2">{namedCell.difference==="same"?"Same text":"Text differs"}</p>}
  </div>;
  if (project) return edition ? <div className="grid gap-2">
    {children}
    <div className="grid gap-1 rounded-xl bg-surface-elevated px-3 py-2" data-translation-comparison>
      <p className="text-xs font-medium text-fg-secondary">Compare: <bdi>{edition.title}</bdi></p>
      {alternate
        ? <><EditionText language={edition.language}>{alternate}</EditionText>{missing}</>
        : waiting ? <Skeleton className="h-6 w-full" /> : <p className="text-xs text-fg-secondary">{failed ? <>This edition could not be loaded. {retry}</> : "This verse isn’t available in this edition."}</p>}
    </div>
  </div> : children;
  if (alternate && missing) return <div className="grid gap-1"><EditionText language={edition?.language}>{alternate}</EditionText>
    <p className="text-xs leading-snug text-fg-secondary"><bdi>{edition?.title}</bdi> shown. Not available in <bdi>{first.title}</bdi>.</p></div>;
  if (alternate) return <EditionText language={edition?.language}>{alternate}</EditionText>;
  if (waiting) return <Skeleton className="h-12 w-full" />;
  return edition ? <div className="grid gap-1">
    {children}
    <p className="text-xs leading-snug text-fg-secondary">Default text shown. {failed ? <><bdi>{edition.title}</bdi> could not be loaded. {retry}</> : <>Not available in <bdi>{edition.title}</bdi>.</>}</p>
  </div> : children;
}

export function PublicTranslationSelector({ book, project, defaultTitle, choices, onChoose }: {
  book: string;
  project?: string;
  defaultTitle: string;
  choices: PublicTranslationChoice[];
  onChoose?: (edition: string | null) => void;
}) {
  const [ranking, choose] = usePublicTranslation(book, project), selected = ranking[0];
  const router = useRouter();
  const id = useId();
  if (!choices.length) return null;
  return (
    <div className="mb-4 grid gap-1.5 text-sm font-medium">
      <span className="flex items-center gap-1.5">{project && <ArrowLeftRight className="size-4 shrink-0" aria-hidden="true"/>}{project ? "Compare translation" : "Translation edition"}</span>
      <SelectMenu label={project ? "Compare translation" : "Translation edition"} descriptionId={`${id}-hint`} fullWidth
        value={selected ?? ""}
        options={[{value:"",label:project ? "No comparison" : `${defaultTitle} (default)`},...rankOptions(selected,choices)]}
        onChange={value=>{const choice=choices.find(item=>item.slug===value);if(!project&&choice?.kind==="source-edition"&&choice.editionHref){router.push(choice.editionHref);return;}const edition=value||null;choose(0,edition);onChoose?.(edition);}}/>
      <p id={`${id}-hint`} className="text-xs font-normal leading-snug text-fg-secondary">{project ? "Only you see this." : choices.some(choice=>choice.kind==="source-edition") ? "Source editions open with their own numbering and footnotes. Other editions use the default for uncovered verses." : selected ? "Applies to this whole collection." : "Uncovered verses use the default."}</p>
      {choices.find(c=>c.slug===selected)?.kind==="named-base"&&<p className="text-xs text-fg-secondary">{choices.find(c=>c.slug===selected)?.category} · <Link href="/legal/attributions" prefetch={false} className="text-md-primary underline">Sources and credits</Link></p>}
      <FallbackSelects ranking={ranking} choices={choices.filter(choice=>!choice.kind)} end={project ? "Leave it out" : defaultTitle} onChoose={choose}/>
    </div>
  );
}
