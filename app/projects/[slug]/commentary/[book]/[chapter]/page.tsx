import {countFeatureUse} from "@/lib/feature-use-server";
import { notificationReturn } from "@/lib/notifications";
import { validReviewId } from "@/lib/personal-review";
import { loadAccountShell } from "@/lib/account-shell";
import { currentReaderProjects } from "@/lib/reader-projects";
import { Suspense } from "react";
import { parseResumeVerse } from "@/lib/reader-resume";
import { currentProjectResume, readerResumeCookie } from "@/lib/project-resume";
import { currentUser } from "@/lib/supabase/server";
import { RememberProject } from "@/app/components/remember-project";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import {NewProjectGuidance} from "@/app/components/new-project-guidance";
import { StatusNotice } from "@/app/components/status-notice";
import { readerFontClass } from "@/lib/reader-fonts";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { publicBooks } from "@/lib/scripture";
import { Reader } from "@/app/read/[book]/[chapter]/reader";
import { guestReaderDraftsEnabled } from "@/lib/guest-reader-feature";
import { ScreenTip } from "@/app/components/screen-tip";
import { StudioShell } from "./studio-shell";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";
import { relatedTraditions, researchCollection } from "@/lib/related-passage-collection";
import { LiveCommentaryOrder } from "./order-live";
import { loadProjectChapterContent, type ChapterQuery } from "./chapter-content";
import type { CommentaryRoute } from "./context";

export default function ProjectCommentaryPage(props:{params:Promise<CommentaryRoute>;searchParams:Promise<ChapterQuery>}) {
  return <Suspense fallback={<main className={`flex w-full min-w-0 flex-1 flex-col ${readerFontClass}`}><ReaderSkeleton project /></main>}><ProjectCommentary {...props}/></Suspense>;
}
async function ProjectCommentary({params,searchParams}:{params:Promise<CommentaryRoute>;searchParams:Promise<ChapterQuery>}) {
  const [route,query]=await Promise.all([params,searchParams]);
  const [data, account, {user},projects,resume,tradition] = await Promise.all([loadProjectChapterContent(route,query),loadAccountShell(),currentUser(),currentReaderProjects(),currentProjectResume(),loadOpeningTradition(relatedTraditions,route.slug)]);
  await countFeatureUse("editor");
  const requestedCommentary = typeof query.commentary === "string" && /^[1-9]\d{0,14}$/.test(query.commentary) ? query.commentary : undefined;
  const requestedReply=requestedCommentary?validReviewId(query.reply):null;
  const reviewReturn=requestedReply?notificationReturn(query.reviewReturn,"commentary",requestedReply):undefined;
  const owned=projects.find(item=>item.slug===route.slug&&item.role==="owner");
  return <main className={`flex w-full min-w-0 flex-1 flex-col ${readerFontClass}`}>
    <RememberProject cookie={data.cookie} project={route.slug} book={data.chapter.slug} chapter={data.chapter.chapter} verse={data.selection?.verse} end={data.highlight?.end} continuous/>
    {query.created === "1" ? <><RedirectSuccessToast message="Project created." parameter="created" />{projects.find(item=>item.slug===route.slug)?.role==="owner"&&<div className="mx-auto w-full max-w-7xl px-4"><NewProjectGuidance slug={route.slug} reader/></div>}</> : null}
    {query.created!=="1"&&projects.some(item=>item.slug===route.slug&&item.role!=="viewer")&&<ScreenTip screen="project"/>}
    {data.notice&&<div className="mx-auto w-full max-w-7xl px-4 py-2"><StatusNotice tone={query.error?"error":"warning"}>{data.notice}</StatusNotice></div>}
    <LiveCommentaryOrder key={data.projectId} projectId={data.projectId}>
    <StudioShell naming={account.readerNaming} researchScope={researchCollection(tradition)} key={`${route.slug}-${data.chapter.slug}-${data.chapter.chapter}-${data.numbering}-${data.highlight?.start ?? ""}-${data.highlight?.end ?? ""}-${requestedCommentary ?? ""}-${requestedReply??""}`} initial={data.selection} panels={data.panels} panelRevisions={data.panelRevisions} project={route.slug} guestDrafts={guestReaderDraftsEnabled()} importProject={owned&&data.projectId} receiptAccount={user?.id} notebook={user&&!user.is_anonymous?user.id:undefined} projectIdentity={projects.find(item=>item.slug===route.slug)} projectDirectory={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null}
      autoOpenCommentary={query.openCommentary==="1"} focusCommentary={requestedCommentary} focusReply={requestedReply??undefined} reviewReturn={reviewReturn}
      introductions={data.introductionPanel} initialKey={`${data.chapter.slug}:${data.chapter.chapter}`} reader={
      <Reader naming={account.readerNaming} initial={data.chapter} chapterIndex={Object.fromEntries(publicBooks().map(book=>[book.slug,book.chapters]))} highlight={data.highlight} project={route.slug}
        resumeVerse={parseResumeVerse(query.resume)} positionCookie={user ? readerResumeCookie(user.id) : undefined}
        numbering={data.numbering} coverage={data.coverage} english={data.english} verseStart={data.verseStart} introduction={data.fallbackIntro} hasIntroductions={Boolean(data.introductionPanel)}/>
    }/>
    </LiveCommentaryOrder>
  </main>;
}
