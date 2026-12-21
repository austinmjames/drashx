import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjects } from "@/lib/reader-projects";
import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2, Files, Pencil } from "lucide-react";
import { Suspense } from "react";
import { StatusNotice } from "@/app/components/status-notice";
import { Skeleton } from "@/app/components/skeleton";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { managerArticleId, articleScopeLabel, projectArticlesHref } from "@/lib/article-manager";
import { introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { ArticleProse } from "../commentary/[book]/[chapter]/introductions/article-prose";
import { introHref, type Article } from "../commentary/[book]/[chapter]/introductions/data";
import { managerContext, managerList, managerEditorHref } from "./manager-data";
import { publicBooks } from "@/lib/scripture";
import { ArticleLocation } from "./article-location";
import { ArticleActions } from "./article-actions";
import { importWordManuscript } from "./import-actions";
export const metadata:Metadata={title:"Articles · DrashX",robots:{index:false,follow:false}};
const control="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-md-secondary-container text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-focus-ring";

async function ArticleManager({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{article?:string}>}) {
  const {slug}=await params;
  const query=await searchParams;
  const [ctx,directory]=await Promise.all([managerContext(slug),currentReaderProjects()]);
  const badge=directory.find(item=>item.slug===slug)?.badge;
  const listing=await managerList(ctx);
  const manager=projectArticlesHref(slug);
  const id=managerArticleId(query.article);
  const selected=listing?.articles.find(a=>a.id===id);
  const detail=selected?await ctx.supabase.from("chapter_intro_articles").select("id,title,body,body_doc,scope,book_id,chapter_id,section_id,position")
    .eq("project_id",ctx.project.id).eq("id",selected.id).maybeSingle().returns<Article|null>():null;
  const row=detail?.data;
  const doc=row?(row.body_doc??commentaryDocument(row.body) as IntroNode):null;
  const footnotes=row?introFootnotes(row.body_doc):[];
  const editor=selected&&listing?managerEditorHref(slug,selected,listing.books):null;
  const peers=selected&&listing?listing.articles.filter(a=>a.scope===selected.scope&&a.book_id===selected.book_id&&a.chapter_id===selected.chapter_id&&a.section_id===selected.section_id):[];
  const position=peers.findIndex(a=>a.id===selected?.id);
  const portions=selected&&ctx.canEdit?await ctx.supabase.from("sections").select("id,title").eq("kind","parashah").order("title").limit(100):null;
  const initialLocation=selected&&listing?{
    scope:selected.scope,book:listing.books.get(selected.book_id??selected.chapters?.book_id??0)?.slug??"genesis",
    chapter:selected.chapters?.number??1,section:selected.section_id
  }:null;
  return <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-3 px-3 py-4 sm:px-6">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><Files aria-hidden="true" className="size-5"/> Articles</h1>
        <p className="flex min-w-0 items-center gap-1.5 text-sm text-fg-secondary"><ProjectBadge slug={slug} badge={badge}/><bdi className="wrap-anywhere">{ctx.project.title}</bdi></p>
      </div>
      {ctx.canEdit&&<Link href={introHref({slug,book:"genesis",chapter:"1"},"new","project")+"&from=manager"} prefetch={false} aria-label="New project article" title="New project article" className={control}><FilePlus2 aria-hidden="true" className="size-5"/></Link>}
    </header>
    {ctx.canEdit&&<form action={importWordManuscript.bind(null, slug)} className="grid gap-2 rounded-2xl bg-md-surface-container p-3">
      <label className="grid gap-1 text-sm font-medium">Import Word manuscript
        <input name="manuscript" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required className="text-sm"/>
      </label>
      <p className="text-sm text-fg-secondary">Imports paragraph text as project articles. Hebrew and Greek stay in the order stored in the document.</p>
      <button className="inline-flex min-h-11 w-fit items-center rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container" type="submit">Import manuscript</button>
    </form>}
    {!listing ? <StatusNotice tone="error">Articles could not be loaded. Please reload and try again.</StatusNotice> :
      <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
        <section aria-label="Project articles" className={`${selected?"hidden md:block":""} min-w-0 rounded-2xl border border-border-subtle bg-md-surface-container p-2`}>
          {query.article&&!selected&&<StatusNotice tone="warning">This article is unavailable in the current project.</StatusNotice>}
          {listing.articles.length===0?<p className="p-3 text-sm text-fg-secondary">No articles in this project yet.</p>:<ul className="grid gap-1">
            {listing.articles.map(a=><li key={a.id}><Link href={projectArticlesHref(slug,a.id)} aria-current={a.id===id?"page":undefined} prefetch={false}
              className="grid min-h-12 min-w-0 gap-0.5 rounded-xl px-3 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=page]:bg-md-secondary-container">
              <span className="wrap-anywhere font-medium">{a.title||"Untitled article"}</span>
              <span className="wrap-anywhere text-xs text-fg-secondary">{articleScopeLabel(a,listing.books)}</span>
            </Link></li>)}
          </ul>}
        </section>
        <section aria-label="Article preview" className={`${selected?"":"hidden md:block"} min-w-0 rounded-2xl border border-border-subtle bg-canvas p-3 sm:p-4`}>
          {!selected?<p className="text-sm text-fg-secondary">Select an article to preview it.</p>:
            <>
              <header className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-2">
                <div className={pageBackTitleRowClass}><div className="md:hidden"><PageBackLink href={manager} label="Back to articles"/></div><h2 className="min-w-0 wrap-anywhere text-xl font-semibold">{selected.title||"Untitled article"}</h2></div>
                {ctx.canEdit&&<div className="flex flex-wrap gap-1 items-start">
                  {editor&&<Link href={editor} title="Edit article" aria-label="Edit article" className={control}><Pencil aria-hidden="true" className="size-4"/></Link>}
                  <ArticleActions slug={slug} id={selected.id} canUp={position>0} canDown={position>=0&&position<peers.length-1}/>
                </div>}
              </header>
              <p className="mb-3 text-xs text-fg-secondary">{articleScopeLabel(selected,listing.books)}</p>
              {ctx.canEdit&&initialLocation&&<div className="mb-3"><ArticleLocation key={`${selected.id}:${selected.scope}:${selected.book_id}:${selected.chapter_id}:${selected.section_id}`} slug={slug} id={selected.id} initial={initialLocation}
                books={publicBooks().map(book=>({slug:book.slug,title:book.title,chapters:[...book.chapters]}))} portions={portions?.data??[]}/></div>}
              {detail?.error||!doc?<StatusNotice tone="warning">This article could not be previewed.</StatusNotice>:
                <article className="min-w-0 space-y-3 leading-relaxed [overflow-wrap:anywhere]">
                  <ArticleProse node={doc}/>
                  {footnotes.length>0&&<details><summary className="cursor-pointer text-sm font-medium">Footnotes ({footnotes.length})</summary><ol className="mt-2 grid gap-2">{footnotes.map(note=><li key={note.number} className="whitespace-pre-wrap text-sm"><span className="me-2 font-mono">{`{${note.number}}`}</span>{note.body}</li>)}</ol></details>}
                </article>}
            </>}
        </section>
      </div>}
  </main>;
}

export default function Page(props:Parameters<typeof ArticleManager>[0]){
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-6xl gap-4 p-5"><Skeleton className="h-10 w-36"/><Skeleton className="h-72 w-full"/></main>}><ArticleManager {...props}/></Suspense>;
}
