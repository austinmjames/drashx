import { Suspense } from "react";
import { RememberProject } from "@/app/components/remember-project";
import { StatusNotice } from "@/app/components/status-notice";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { Reader } from "@/app/read/[book]/[chapter]/reader";
import { pickerDivisions } from "@/lib/scripture";
import { StudioShell } from "./studio-shell";
import { loadProjectChapterContent, type ChapterQuery } from "./chapter-content";
import type { CommentaryRoute } from "./context";

export default function ProjectCommentaryPage(props:{params:Promise<CommentaryRoute>;searchParams:Promise<ChapterQuery>}) {
  return <Suspense fallback={<main aria-busy="true"><ReaderSkeleton /></main>}><ProjectCommentary {...props}/></Suspense>;
}
async function ProjectCommentary({params,searchParams}:{params:Promise<CommentaryRoute>;searchParams:Promise<ChapterQuery>}) {
  const [route,query]=await Promise.all([params,searchParams]);
  const data=await loadProjectChapterContent(route,query);
  return <main className="flex w-full min-w-0 flex-1 flex-col">
    <RememberProject cookie={data.cookie} project={route.slug} book={data.chapter.slug} chapter={data.chapter.chapter} verse={data.selection?.verse} continuous/>
    {data.notice&&<div className="mx-auto w-full max-w-7xl px-4 py-2"><StatusNotice tone={query.error?"error":"warning"}>{data.notice}</StatusNotice></div>}
    <StudioShell key={`${route.slug}-${data.chapter.slug}-${data.chapter.chapter}`} initial={data.selection} panels={data.panels} project={route.slug}
      introductions={data.introductionPanel} initialKey={`${data.chapter.slug}:${data.chapter.chapter}`} reader={
      <Reader initial={data.chapter} divisions={pickerDivisions()} highlight={data.highlight} project={route.slug}
        english={data.english} verseStart={data.verseStart} introduction={data.fallbackIntro} hasIntroductions={Boolean(data.introductionPanel)}/>
    }/>
  </main>;
}
