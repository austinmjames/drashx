import { loadAccountShell } from "@/lib/account-shell";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { JsonLd } from "@/app/components/json-ld";
import { absoluteUrl, bookData, breadcrumbsData, chapterSeo, publicMetadata } from "@/lib/public-seo";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { NativeChapterPreview } from "@/app/components/native-chapter-preview";
import { StudioShell } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { projectPassageHref } from "@/lib/project-passage";
import { currentProjectResume, readerResumeCookie } from "@/lib/project-resume";
import { parseResumeVerse } from "@/lib/reader-resume";
import { currentUser } from "@/lib/supabase/server";
import { parseVerseQuery } from "@/lib/reader-types";
import { loadChapter, publicBooks } from "@/lib/scripture";
import { Reader } from "./reader";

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
        <main className="flex flex-1 flex-col">
          <ReaderSkeleton />
        </main>
      }
    >
      <ChapterPreviewBoundary params={params} searchParams={searchParams}/>
    </Suspense>
  );
}

async function ChapterPreviewBoundary(props:{
  params:Promise<{book:string;chapter:string}>;
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const [{book,chapter},query]=await Promise.all([props.params,props.searchParams]);
  const anchor=parseResumeVerse(query.resume)??parseVerseQuery(typeof query.v==="string"?query.v:undefined)?.start??null;
  return <Suspense fallback={<main className="flex flex-1 flex-col"><NativeChapterPreview book={book} chapter={chapter} anchor={anchor}/></main>}><Chapter {...props}/></Suspense>;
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
  const openingSavedPosition = typeof query.resume === "string" && /^(0|[1-9]\d{0,3})$/.test(query.resume);
  const resume = openingSavedPosition ? null : await currentProjectResume();
  if (resume) redirect(projectPassageHref(resume.project.slug, seo.book.slug, number, highlight?.start));
  const [loaded, account, { user }] = await Promise.all([loadChapter(book, number),loadAccountShell(),currentUser()]);
  if (!loaded) notFound();

  return (
    <main className="flex flex-1 flex-col">
      <JsonLd value={breadcrumbsData(seo.crumbs)} />
      <JsonLd value={{
        "@context": "https://schema.org", "@type": "Chapter", name: seo.heading,
        url: absoluteUrl(seo.path), position: number, description: seo.description,
        inLanguage: [seo.book.languageCode, "en"],
        isPartOf: bookData(seo.book.title, seo.crumbs.at(-2)?.path ?? "/browse", seo.book.languageCode),
      }} />
      <div className="w-full min-w-0 px-4 pt-1 md:px-6"><PublicBreadcrumbs trail={seo.crumbs} /></div>
      <StudioShell key={`${loaded.slug}-${loaded.chapter}-${verse ?? ""}`} reader={<Reader
        key={`${loaded.slug}-${loaded.chapter}-${verse ?? ""}`}
        naming={account.readerNaming}
        initial={loaded}
        chapterIndex={Object.fromEntries(publicBooks().map(book=>[book.slug,book.chapters]))}
        highlight={highlight}
        resumeVerse={parseResumeVerse(query.resume)}
        positionCookie={user ? readerResumeCookie(user.id) : undefined}
      />} />
    </main>
  );
}
