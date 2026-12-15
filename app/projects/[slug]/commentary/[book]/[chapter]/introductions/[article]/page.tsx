import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { Fragment, Suspense, type ReactNode } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import type { IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../../context";
import { addIntroNote, deleteIntro, saveIntro } from "../actions";
import { getIntro, type Note } from "../data";
import { IntroArticle } from "../intro-article";
import { IntroEditor } from "../intro-editor";

export const metadata: Metadata = {title:"Chapter Introductions · DrashX",robots:{index:false,follow:false}};

function Prose({ node }: { node:IntroNode }) {
  const children=node.content?.map((item,index)=><Prose key={index} node={item}/>);
  switch(node.type) {
    case "text":return (node.marks??[]).reduce<ReactNode>((n,m)=>m.type==="bold"?<strong>{n}</strong>:
      m.type==="italic"?<em>{n}</em>:m.type==="underline"?<u>{n}</u>:n,node.text??"");
    case "hardBreak":return <br/>;
    case "paragraph":return <p>{children}</p>;
    case "heading":return node.attrs?.level===3?<h3 className="text-xl font-semibold">{children}</h3>:<h2 className="text-2xl font-semibold">{children}</h2>;
    case "bulletList":return <ul className="list-disc ps-7">{children}</ul>;
    case "orderedList":return <ol className="ps-7" type={node.attrs?.listStyle==="lower-alpha"?"a":node.attrs?.listStyle==="upper-alpha"?"A":"1"} start={node.attrs?.start}>{children}</ol>;
    case "listItem":return <li>{children}</li>;
    default:return <Fragment>{children}</Fragment>;
  }
}
async function Content({ params }: {params:Promise<CommentaryRoute & {article:string}>}) {
  const {article,...route}=await params;
  const ctx=await commentaryContext(route);
  const back=commentaryHref(route)+"#chapter-introductions";
  const isNew=article==="new";
  const id=Number(article);
  if(isNew && !ctx.canEdit || !isNew && (!Number.isSafeInteger(id)||id<1)) notFound();
  let child:ReactNode;
  if(isNew) {
    child=<><h1 className="text-3xl font-semibold">New chapter introduction</h1><IntroEditor title="" save={saveIntro.bind(null,route,null)}/></>;
  } else {
    const {data,error}=await getIntro(ctx,id);
    if(error || !data) notFound();
    const notes=await ctx.supabase.from("chapter_intro_notes")
      .select("id,parent_id,author_id,quote,body,created_at").eq("article_id",id).order("id").returns<Note[]>();
    const fallback=commentaryDocument(data.body) as IntroNode;
    child=<>{notes.error&&<StatusNotice tone="warning">Private notes could not be loaded.</StatusNotice>}
      <IntroArticle article={{...data,body_doc:data.body_doc??fallback}} notes={notes.data??[]} me={ctx.user.id}
        save={ctx.canEdit?saveIntro.bind(null,route,id):undefined} remove={ctx.canEdit?deleteIntro.bind(null,route,id):undefined}
        addNote={addIntroNote.bind(null,route,id)}><Prose node={data.body_doc??fallback}/></IntroArticle></>;
  }
  return <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-5 px-4 py-6 md:px-8">
    <div className="flex flex-wrap items-center gap-3">
      <Link href={back} className={accountSecondaryButtonClass}><ArrowLeft aria-hidden="true" className="size-4"/> Chapter Introductions</Link>
      <span className="text-sm text-fg-secondary">{ctx.catalog.title} {ctx.number}</span>
    </div>
    {child}
  </main>;
}
export default function Page(props:Parameters<typeof Content>[0]) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-6xl gap-5 p-5"><Skeleton className="h-10 w-52"/><Skeleton className="h-72 w-full"/></main>}><Content {...props}/></Suspense>;
}
