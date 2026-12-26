import { pageTitleClass } from "@/app/components/page-header";
import { FootnoteText } from "@/app/components/footnote-text";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import { decodeLinkShareState,linkShareReviewPath,linkSharePath } from "@/lib/link-share";
import { decodeWorkState,workReviewPath,publicWorkPath } from "@/lib/public-work-publication";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {siteUrl} from "@/lib/site-url";
import {enrichMentionCandidates,memberNames,memberAvatars} from "@/lib/collaboration-identity";
import { projectReplyAvailability } from "@/lib/project-reply-availability";
import { nestedRepliesAvailable, articleMentionsAvailable, replyBranchesAvailable } from "@/lib/reply-thread-feature";
import { notificationReturn } from "@/lib/notifications";
import { parseMentionTargets, validReviewId, type MentionTarget } from "@/lib/personal-review";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { commentaryContext, type CommentaryRoute } from "../../context";
import { addIntroNote, deleteIntro, saveIntro, resolveIntroNote } from "../actions";
import { getIntro, resolveIntroTabs, choicesFor, introsBack, type Note } from "../data";
import { IntroArticle } from "../intro-article";
import {loadArticleLimit} from "@/lib/article-limit-server";
import { projectSources } from "@/lib/project-sources";
import { projectToolsAvailable } from "@/lib/project-tools-server";
import { IntroEditor } from "../intro-editor";
import {articleNewTarget} from "@/lib/article-draft";
import { ArticleProse } from "../article-prose";
import { projectArticlesHref } from "@/lib/article-manager";
import { saveManagerIntro, deleteManagerIntro } from "../actions";

export const metadata: Metadata = {title:"Articles · DrashX",robots:{index:false,follow:false}};

async function Content({ params,searchParams }: {params:Promise<CommentaryRoute & {article:string}>;searchParams:Promise<{scope?:string;mode?:string;from?:string;note?:string;reviewReturn?:string}>}) {
  const {article,...route}=await params;
  const ctx=await commentaryContext(route);
  const tabs=await resolveIntroTabs(ctx);
  const query=await searchParams;
  const requested=query.scope??"chapter";
  const manager=query.from==="manager";
  let back=manager?projectArticlesHref(route.slug):introsBack(route,requested);
  const isNew=article==="new";
  const id=Number(article);
  if(isNew && !ctx.canEdit || !isNew && (!Number.isSafeInteger(id)||id<1)) notFound();
  const planLimit=ctx.canEdit?await loadArticleLimit(ctx.supabase,ctx.project.id):undefined;
  const sources=ctx.canEdit&&await projectToolsAvailable(ctx.supabase,ctx.project.id)?projectSources(ctx.project.id,route.slug):undefined;
  let child:ReactNode;
  if(isNew) {
    const choice=choicesFor(tabs).find(scope=>scope.key===requested);
    if(!choice)notFound();
    child=<><div className={pageBackTitleRowClass}><PageBackLink href={back} label="Back to articles" guarded={manager}/>
      <h1 className={pageTitleClass}>New article</h1></div><p className="text-fg-secondary">{choice.label}</p><IntroEditor key={`${ctx.user.id}:${ctx.project.id}:new:${articleNewTarget(choice)}`} title="" sources={sources} planLimit={planLimit} draftScope={{accountId:ctx.user.id,projectId:ctx.project.id,entryId:null,newTarget:articleNewTarget(choice)}} cancelHref={back} save={(manager?saveManagerIntro:saveIntro).bind(null,route,null,choice.key)}/></>;
  } else {
    const loaded=await getIntro(ctx,id,tabs);
    if(!loaded)notFound();
    const {article:data,choice}=loaded;
    back=manager?projectArticlesHref(route.slug,id):introsBack(route,choice.key);
    const footnotes=introFootnotes(data.body_doc);
    const [publicationResult,linkResult]=await Promise.all([ctx.supabase.rpc("my_work_publication",{p_project:ctx.project.id,p_kind:"article",p_id:id}),ctx.supabase.rpc("my_link_share",{p_project:ctx.project.id,p_kind:"article",p_source:id})]);
    const linkState=linkResult.error?null:decodeLinkShareState(linkResult.data);
    const publication=publicationResult.error?null:decodeWorkState(publicationResult.data);
    const readNotes=(threaded:boolean,branches=false,mentions=false)=>ctx.supabase.from("chapter_intro_notes")
      .select(`id,parent_id,author_id,quote,body,created_at${threaded?",thread_root_id":""}${branches?",resolved_at":""}${mentions?",mention_targets":""}`).eq("article_id",id).order("id").returns<Note[]>();
    let threaded=await nestedRepliesAvailable(ctx.supabase);
    let branches=threaded&&await replyBranchesAvailable(ctx.supabase);
    let articleMentions=threaded&&await articleMentionsAvailable(ctx.supabase);
    let notes=await readNotes(threaded,branches,articleMentions);
    if(articleMentions&&notes.error&&["42703","PGRST204"].includes(notes.error.code)){articleMentions=false;notes=await readNotes(threaded,branches);}
    if(branches&&notes.error&&["42703","PGRST204"].includes(notes.error.code)){branches=false;notes=await readNotes(threaded,false,articleMentions);}
    if(threaded&&notes.error&&["42703","PGRST204"].includes(notes.error.code)){threaded=false;branches=false;articleMentions=false;notes=await readNotes(false);}
    if(notes.error){threaded=false;branches=false;articleMentions=false;}
    const [candidates,identities,avatars]=await Promise.all([ctx.supabase.rpc("review_mention_candidates",{p_project:ctx.project.id}),ctx.supabase.rpc("studio_member_names",{p_project:ctx.project.id}),ctx.supabase.rpc("studio_member_looks",{p_project:ctx.project.id})]);

    const mentionAliases: MentionTarget[]=enrichMentionCandidates(!candidates.error&&Array.isArray(candidates.data)?candidates.data.flatMap(value=>parseMentionTargets([value])??[]):[],memberNames(identities.error?null:identities.data),memberAvatars(avatars.error?null:avatars.data));
    const replyAvailability=ctx.access.allows("add_replies")?await projectReplyAvailability(ctx.supabase,ctx.project.id,(notes.data??[]).map(n=>n.author_id)):null;
    const requestedNote=threaded?validReviewId(query.note):null;
    const returnToReview=requestedNote?notificationReturn(query.reviewReturn,"article",requestedNote):undefined;
    const hasTarget=requestedNote&&notes.data?.some(note=>note.id===requestedNote);
    const fallback=commentaryDocument(data.body) as IntroNode;
    child=<>{linkState&&(linkState.enabled||linkState.state!=="none")&&<GuardedWorkspaceLink className="self-start rounded-full px-3 py-2 text-sm text-fg-primary hover:bg-md-surface-container" href={linkShareReviewPath(route.slug,"article",id)}>Share article</GuardedWorkspaceLink>}{linkState?.visible&&linkState.state==="shared"&&linkState.id&&<div className="self-start"><PublishedWorkShareButton url={siteUrl()+linkSharePath(linkState.id)} workKind="article"/></div>}{publication&&(publication.enabled||publication.state!=="none")&&<GuardedWorkspaceLink className="self-start rounded-full px-3 py-2 text-sm text-fg-primary hover:bg-md-surface-container" href={workReviewPath(route.slug,"article",id)}>Review publication</GuardedWorkspaceLink>}{publication?.enabled&&publication.projectVisible&&publication.state==="published"&&publication.id&&<div className="self-start"><PublishedWorkShareButton url={siteUrl()+publicWorkPath(publication.id)} workKind="article"/></div>}{notes.error&&<StatusNotice tone="warning">Private notes could not be loaded.</StatusNotice>}{requestedNote&&!hasTarget&&<StatusNotice tone="warning">That article reply is no longer available.</StatusNotice>}
      <IntroArticle key={`${ctx.user.id}:${ctx.project.id}:${id}`} projectId={ctx.project.id} sources={sources} planLimit={planLimit} backHref={returnToReview??back} backLabel={returnToReview?"Return to review queue":undefined} focusNote={hasTarget?requestedNote??undefined:undefined} article={{...data,body_doc:data.body_doc??fallback}} notes={notes.data??[]} threaded={threaded} branchResolution={branches} resolveNote={branches?resolveIntroNote.bind(null,route,id):undefined} canResolveAny={ctx.access.isAdmin} canResolveOwn={ctx.access.allows("resolve_replies")} articleMentions={articleMentions} replyAvailability={replyAvailability} mentionAliases={mentionAliases} me={ctx.user.id} initialEdit={ctx.canEdit&&query.mode==="edit"}

        manager={manager} save={ctx.canEdit?(manager?saveManagerIntro:saveIntro).bind(null,route,id,choice.key):undefined} remove={ctx.canEdit?(manager?deleteManagerIntro:deleteIntro).bind(null,route,id):undefined}
        addNote={ctx.access.allows("add_replies") ? addIntroNote.bind(null,route,id) : undefined}><ArticleProse node={data.body_doc??fallback}/>
        {footnotes.length>0 && <details><summary className="cursor-pointer text-sm font-medium">Footnotes ({footnotes.length})</summary>
          <ol className="mt-2 grid gap-2">{footnotes.map(note=><li key={note.number} className="whitespace-pre-wrap text-sm"><span className="me-2 font-mono">{`{${note.number}}`}</span><FootnoteText body={note.body}/></li>)}</ol>
        </details>}</IntroArticle></>;
  }
  return <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-5 px-4 py-6 md:px-8">
    <p className="text-sm text-fg-secondary">{ctx.catalog.title} {ctx.number}</p>
    {child}
  </main>;
}
export default function Page(props:Parameters<typeof Content>[0]) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-6xl gap-5 p-5"><Skeleton className="h-10 w-52"/><Skeleton className="h-72 w-full"/></main>}><Content {...props}/></Suspense>;
}
