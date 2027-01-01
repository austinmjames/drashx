import {countFeatureUse} from "@/lib/feature-use-server";
import {withOpenCommentary} from "@/lib/public-writing-return";
import { loadAccountShell } from "@/lib/account-shell";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { currentReaderProjects } from "@/lib/reader-projects";
import { Suspense } from "react";
import { readerBookName } from "@/lib/reader-names";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { JsonLd } from "@/app/components/json-ld";
import { absoluteUrl, bookData, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { readerFontClass } from "@/lib/reader-fonts";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";
import { relatedTraditions, researchCollection } from "@/lib/related-passage-collection";
import { StudioShell } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { projectPassageHref } from "@/lib/project-passage";
import { currentProjectResume, currentWorkspaceProject, projectResumeCookie, readerResumeCookie } from "@/lib/project-resume";
import { parseResumeVerse } from "@/lib/reader-resume";
import { currentUser } from "@/lib/supabase/server";
import { parseVerseQuery } from "@/lib/reader-types";
import { loadChapter, publicBooks } from "@/lib/scripture";
import { chapterStudy } from "@/lib/chapter-study";
import { OpenInProject } from "./open-in-project";
import { ChapterStudyNotes } from "./chapter-study-notes";
import { Reader } from "./reader";
import { guestReaderDraftsEnabled } from "@/lib/guest-reader-feature";
import { ScreenTip } from "@/app/components/screen-tip";
import {personalMarksAvailable} from "@/lib/personal-reading-marks-server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}): Promise<Metadata> {
  const { book, chapter } = await params;
  const seo = chapterSeo(book, chapter);
  if (!seo) notFound();
  return publicMetadata(seo.title, seo.description, seo.path, seo.image, `${seo.heading} reading preview`);
}

export default function ReadPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main data-dx-public-reader className={`flex flex-1 flex-col ${readerFontClass}`}>
          <ReaderSkeleton />
        </main>
      }
    >
      <Chapter params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Chapter({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { book, chapter } = await params;
  const query = await searchParams;
  const seo = chapterSeo(book, chapter);
  if (!seo) notFound();
  const number = seo.chapter;
  const verse = typeof query.v === "string" ? query.v : undefined;
  const highlight = parseVerseQuery(verse);
  const openCommentary = query.openCommentary === "1" && Boolean(highlight);
  const openingSavedPosition = typeof query.resume === "string" && /^(0|[1-9]\d{0,3})$/.test(query.resume);
  const workspace = await currentWorkspaceProject();
  if (!openingSavedPosition && workspace) {
    if (highlight) {
      const target=projectPassageHref(workspace.slug, seo.book.slug, number, highlight.start, highlight.end);
      redirect(openCommentary?withOpenCommentary(target):target);
    }
    return <main data-dx-public-reader className={`flex flex-1 flex-col ${readerFontClass}`}><OpenInProject project={workspace.slug} book={seo.book.slug} chapter={number} /><ReaderSkeleton /></main>;
  }
  await countFeatureUse("reader");
  const [loaded, account, { user, supabase }, projects, resume, requestHeaders, tradition] = await Promise.all([loadChapter(book, number),loadAccountShell(),currentUser(),currentReaderProjects(),currentProjectResume(),headers(),loadOpeningTradition(relatedTraditions)]);
  if (!loaded) notFound();
  const study = chapterStudy(seo.book.slug, number);
  const targetVerse=openCommentary&&highlight?loaded.verses.find(item=>item.number===highlight.start):undefined;
  const selection=targetVerse?{id:targetVerse.osisId,book:loaded.slug,chapter:loaded.chapter,verse:targetVerse.number,title:readerBookName(account.readerNaming,loaded.slug,loaded.title),translationEditing:loaded.translationEditing}:null;

  return (
    <main data-dx-public-reader className={`flex flex-1 flex-col ${readerFontClass}`}>
      <JsonLd value={breadcrumbsData(seo.crumbs)} />
      <JsonLd value={{
        "@context": "https://schema.org", "@type": "Chapter", name: seo.heading,
        url: absoluteUrl(seo.path), position: number, description: seo.description,
        inLanguage: [seo.book.languageCode, "en"],
        isPartOf: bookData(seo.book.title, seo.crumbs.at(-2)?.path ?? "/browse", seo.book.languageCode),
      }} />
      <div className="w-full min-w-0 px-4 pt-1 md:px-6"><PublicBreadcrumbs trail={seo.crumbs} /></div>
      <ScreenTip screen="reader"/>
      <StudioShell naming={account.readerNaming} researchScope={researchCollection(tradition)} key={`${loaded.slug}-${loaded.chapter}-${verse ?? ""}-${openCommentary}`} initial={selection} autoOpenCommentary={Boolean(selection)} guestDrafts={guestReaderDraftsEnabled()} notebook={user&&!user.is_anonymous?user.id:undefined} publicContext={user ? {projects,activeSlug:workspace?.slug??null,resumeSlug:resume?.project.slug??null,resumeHref:resume?.href??null,storageKey:projectResumeCookie(user.id)+":rail",initialPath:requestHeaders.get("x-drashx-navigation-path")??"/read/"+loaded.slug+"/"+loaded.chapter} : undefined} reader={<Reader
        key={`${loaded.slug}-${loaded.chapter}-${verse ?? ""}`}
        naming={account.readerNaming}
        initial={loaded}
        chapterIndex={Object.fromEntries(publicBooks().map(book=>[book.slug,book.chapters]))}
        highlight={highlight}
        resumeVerse={parseResumeVerse(query.resume)}
        positionCookie={user ? readerResumeCookie(user.id) : undefined}
        study={study && <ChapterStudyNotes book={seo.book.slug} chapter={number} heading={`${readerBookName(account.readerNaming,seo.book.slug,seo.book.title)} ${number}`} naming={account.readerNaming} signedIn={!!user} {...study} />}
        personalMarks={!!user&&!user.is_anonymous&&await personalMarksAvailable(supabase)}
      />} />
    </main>
  );
}
