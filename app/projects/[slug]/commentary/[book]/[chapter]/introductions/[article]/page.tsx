import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment, Suspense, type ReactNode } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { commentaryContext, type CommentaryRoute } from "../../context";
import { addIntroNote, deleteIntro, saveIntro } from "../actions";
import { getIntro, resolveIntroTabs, choicesFor, introsBack, type Note } from "../data";
import { IntroArticle } from "../intro-article";
import { PublishCommentaryControl } from "@/app/components/publish-commentary-control";
import { publishCommentaryPage, unpublishCommentaryPage } from "../../publish-actions";
import { IntroEditor } from "../intro-editor";

export const metadata: Metadata = {title:"Articles · DrashX",robots:{index:false,follow:false}};

function Prose({ node }: { node:IntroNode }) {
  const children=node.content?.map((item,index)=><Prose key={index} node={item}/>);
  switch(node.type) {
    case "text":return (node.marks??[]).reduce<ReactNode>((n,m)=>m.type==="bold"?<strong>{n}</strong>:
      m.type==="italic"?<em>{n}</em>:m.type==="underline"?<u>{n}</u>:n,node.text??"");
    case "hardBreak":return <br/>;
    case "footnoteReference":return node.attrs?.number ? <sup className="px-0.5 font-medium">{`{${node.attrs.number}}`}</sup> : null;
    case "paragraph":return <p>{children}</p>;
    case "heading":return node.attrs?.level===3?<h3 className="text-xl font-semibold">{children}</h3>:<h2 className="text-2xl font-semibold">{children}</h2>;
    case "bulletList":return <ul className="list-disc ps-7">{children}</ul>;
    case "orderedList":return <ol className="ps-7" type={node.attrs?.listStyle==="lower-alpha"?"a":node.attrs?.listStyle==="upper-alpha"?"A":"1"} start={node.attrs?.start}>{children}</ol>;
    case "listItem":return <li>{children}</li>;
    default:return <Fragment>{children}</Fragment>;
  }
}
async function Content({ params,searchParams }: {params:Promise<CommentaryRoute & {article:string}>;searchParams:Promise<{scope?:string;mode?:string}>}) {
  const {article,...route}=await params;
  const ctx=await commentaryContext(route);
  const tabs=await resolveIntroTabs(ctx);
  const query=await searchParams;
  const requested=query.scope??"chapter";
  let back=introsBack(route,requested);
  const isNew=article==="new";
  const id=Number(article);
  if(isNew && !ctx.canEdit || !isNew && (!Number.isSafeInteger(id)||id<1)) notFound();
  let child:ReactNode;
  if(isNew) {
    const choice=choicesFor(tabs).find(scope=>scope.key===requested);
    if(!choice)notFound();
    child=<><div className={pageBackTitleRowClass}><PageBackLink href={back} label="Back to articles" />
      <h1 className="text-3xl font-semibold">New article</h1></div><p className="text-fg-secondary">{choice.label}</p><IntroEditor title="" save={saveIntro.bind(null,route,null,choice.key)}/></>;
  } else {
    const loaded=await getIntro(ctx,id,tabs);
    if(!loaded)notFound();
    const {article:data,choice}=loaded;
    back=introsBack(route,choice.key);
    const footnotes=introFootnotes(data.body_doc);
    const notes=await ctx.supabase.from("chapter_intro_notes")
      .select("id,parent_id,author_id,quote,body,created_at").eq("article_id",id).order("id").returns<Note[]>();
    const published=ctx.isOwner ? await ctx.supabase.from("published_commentary").select("id").eq("project_id",ctx.project.id).eq("kind","introduction").eq("source_id",id).is("unpublished_at",null).maybeSingle() : null;
    const fallback=commentaryDocument(data.body) as IntroNode;
    child=<>{notes.error&&<StatusNotice tone="warning">Private notes could not be loaded.</StatusNotice>}
      <IntroArticle backHref={back} article={{...data,body_doc:data.body_doc??fallback}} notes={notes.data??[]} me={ctx.user.id} initialEdit={ctx.canEdit&&query.mode==="edit"}
        save={ctx.canEdit?saveIntro.bind(null,route,id,choice.key):undefined} remove={ctx.canEdit?deleteIntro.bind(null,route,id):undefined}
        addNote={ctx.access.allows("add_replies") ? addIntroNote.bind(null,route,id) : undefined}
        publishControls={ctx.isOwner ? <PublishCommentaryControl noun="introduction" published={!!published?.data} publish={publishCommentaryPage.bind(null,route,"introduction",id)} unpublish={unpublishCommentaryPage.bind(null,route,"introduction",id)} /> : undefined}><Prose node={data.body_doc??fallback}/>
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
