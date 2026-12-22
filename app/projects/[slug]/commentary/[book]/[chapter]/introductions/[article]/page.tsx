import { projectReplyAvailability } from "@/lib/project-reply-availability";
import { nestedRepliesAvailable, articleMentionsAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, scopedReviewReturn, validReviewId, type MentionTarget } from "@/lib/personal-review";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { commentaryContext, type CommentaryRoute } from "../../context";
import { addIntroNote, deleteIntro, saveIntro } from "../actions";
import { getIntro, resolveIntroTabs, choicesFor, introsBack, type Note } from "../data";
import { IntroArticle } from "../intro-article";
import { IntroEditor } from "../intro-editor";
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
  let child:ReactNode;
  if(isNew) {
    const choice=choicesFor(tabs).find(scope=>scope.key===requested);
    if(!choice)notFound();
    child=<><div className={pageBackTitleRowClass}><PageBackLink href={back} label="Back to articles" guarded={manager}/>
      <h1 className="text-3xl font-semibold">New article</h1></div><p className="text-fg-secondary">{choice.label}</p><IntroEditor title="" save={(manager?saveManagerIntro:saveIntro).bind(null,route,null,choice.key)}/></>;
  } else {
    const loaded=await getIntro(ctx,id,tabs);
    if(!loaded)notFound();
    const {article:data,choice}=loaded;
    back=manager?projectArticlesHref(route.slug,id):introsBack(route,choice.key);
    const footnotes=introFootnotes(data.body_doc);
    const readNotes=(threaded:boolean)=>ctx.supabase.from("chapter_intro_notes")
      .select(`id,parent_id,author_id,quote,body,created_at${threaded?",thread_root_id":""}`).eq("article_id",id).order("id").returns<Note[]>();
    let threaded=await nestedRepliesAvailable(ctx.supabase);
    let notes=await readNotes(threaded);
    if(threaded&&notes.error&&["42703","PGRST204"].includes(notes.error.code)){threaded=false;notes=await readNotes(false);}
    if(notes.error)threaded=false;
    const candidates=threaded?await ctx.supabase.rpc("review_mention_candidates",{p_project:ctx.project.id}):null;
    const mentionAliases: MentionTarget[]=candidates&&!candidates.error&&Array.isArray(candidates.data)?candidates.data.flatMap(value=>parseMentionTargets([value])??[]):[];
    const articleMentions=threaded&&await articleMentionsAvailable(ctx.supabase);
    const replyAvailability=ctx.access.allows("add_replies")?await projectReplyAvailability(ctx.supabase,ctx.project.id,(notes.data??[]).map(n=>n.author_id)):null;
    const requestedNote=threaded?validReviewId(query.note):null;
    const returnToReview=requestedNote?scopedReviewReturn(query.reviewReturn,route.slug,requestedNote,"article"):undefined;
    const hasTarget=requestedNote&&notes.data?.some(note=>note.id===requestedNote);
    const fallback=commentaryDocument(data.body) as IntroNode;
    child=<>{notes.error&&<StatusNotice tone="warning">Private notes could not be loaded.</StatusNotice>}{requestedNote&&!hasTarget&&<StatusNotice tone="warning">That article reply is no longer available.</StatusNotice>}
      <IntroArticle backHref={returnToReview??back} backLabel={returnToReview?"Return to review queue":undefined} focusNote={hasTarget?requestedNote??undefined:undefined} article={{...data,body_doc:data.body_doc??fallback}} notes={notes.data??[]} threaded={threaded} articleMentions={articleMentions} replyAvailability={replyAvailability} mentionAliases={mentionAliases} me={ctx.user.id} initialEdit={ctx.canEdit&&query.mode==="edit"}
        manager={manager} save={ctx.canEdit?(manager?saveManagerIntro:saveIntro).bind(null,route,id,choice.key):undefined} remove={ctx.canEdit?(manager?deleteManagerIntro:deleteIntro).bind(null,route,id):undefined}
        addNote={ctx.access.allows("add_replies") ? addIntroNote.bind(null,route,id) : undefined}><ArticleProse node={data.body_doc??fallback}/>
        {footnotes.length>0 && <details><summary className="cursor-pointer text-sm font-medium">Footnotes ({footnotes.length})</summary>
          <ol className="mt-2 grid gap-2">{footnotes.map(note=><li key={note.number} className="whitespace-pre-wrap text-sm"><span className="me-2 font-mono">{`{${note.number}}`}</span>{note.body}</li>)}</ol>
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
