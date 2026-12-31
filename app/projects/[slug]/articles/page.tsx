import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { pageFrame } from "@/app/components/page-frame";
import { pageTitleClass, PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { actionButtonClass, AddActionLink } from "@/app/components/action-button";
import { FootnoteText } from "@/app/components/footnote-text";
import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2, FileUp, Pencil } from "lucide-react";
import { Suspense } from "react";
import { StatusNotice } from "@/app/components/status-notice";
import { PageBackChevron, pageBackControlClass, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { managerArticleId, articleScopeLabel, projectArticlesHref } from "@/lib/article-manager";
import { introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import { ArticleProse } from "../commentary/[book]/[chapter]/introductions/article-prose";
import { introHref, type Article } from "../commentary/[book]/[chapter]/introductions/data";
import { managerContext, managerList, managerEditorHref } from "./manager-data";
import { publicBooks } from "@/lib/scripture";
import { PendingRouteLink } from "@/app/components/pending-route-link";
import { ArticleActions } from "./article-actions";
export const metadata:Metadata={title:"Articles · DrashX",robots:{index:false,follow:false}};

async function ArticleManager({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{article?:string}>}) {
  const {slug}=await params;
  const query=await searchParams;
  const ctx=await managerContext(slug);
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
  return <main className={pageFrame("wide")}>
    <div className={selected?"hidden md:block":undefined}><PageHeader id="article-manager-heading" title="Articles" actions={ctx.canEdit&&<><Link href={`${manager}/import`} prefetch={false} aria-label="Import from Word" title="Import from Word" className={actionButtonClass("quiet",true)}><FileUp aria-hidden="true" className="size-5"/></Link><AddActionLink href={introHref({slug,book:"genesis",chapter:"1"},"new","project")+"&from=manager"} prefetch={false} label="New project article" icon={FilePlus2} iconOnly/></>}/></div>
    {!listing ? <StatusNotice tone="error" retry>Articles could not be loaded.</StatusNotice> :
      <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
        <section aria-label="Project articles" className={`${selected?"hidden md:block":""} min-w-0 rounded-2xl border border-border-subtle bg-md-surface-container p-2`}>
          {query.article&&!selected&&<StatusNotice tone="warning">This article is unavailable in the current project.</StatusNotice>}
          {listing.articles.length===0?<p className="p-3 text-sm text-fg-secondary">No articles in this project yet.</p>:<ul className="grid gap-1">
            {listing.articles.map(a=><li key={a.id}><PendingRouteLink href={projectArticlesHref(slug,a.id)} aria-current={a.id===id?"page":undefined} prefetch={false}
              className="grid min-h-12 min-w-0 gap-0.5 rounded-xl px-3 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=page]:bg-md-secondary-container">
              <span className="wrap-anywhere font-medium">{a.title||"Untitled article"}</span>
              <span className="wrap-anywhere text-xs text-fg-secondary">{articleScopeLabel(a,listing.books)}</span>
            </PendingRouteLink></li>)}
          </ul>}
        </section>
        <section data-dx-route-panel aria-label="Article preview" className={`${selected?"":"hidden md:block"} min-w-0 rounded-2xl border border-border-subtle bg-canvas p-3 sm:p-4`}>
          {!selected?<p className="text-sm text-fg-secondary">Select an article to preview it.</p>:
            <>
              <header className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-2">
                <div className={`${pageBackTitleRowClass} flex-[1_1_8rem]`}>
                  <PendingRouteLink href={manager} className={`${pageBackControlClass} md:hidden`} aria-label="Back to articles" title="Back to articles"><PageBackChevron/></PendingRouteLink>
                  <h1 className={`${pageTitleClass} md:hidden`} dir="auto">{selected.title||"Untitled article"}</h1>
                  <h2 className="hidden min-w-0 wrap-anywhere text-xl font-semibold md:block" dir="auto">{selected.title||"Untitled article"}</h2>
                </div>
                {ctx.canEdit&&<div className="flex flex-wrap gap-1 items-start">
                  {editor&&<PendingRouteLink href={editor} title="Edit article" className={actionButtonClass("primary")} aria-label="Edit article"><Pencil aria-hidden="true" className="size-4 shrink-0"/> Edit</PendingRouteLink>}
                  <ArticleActions key={selected.id} slug={slug} id={selected.id} canUp={position>0} canDown={position>=0&&position<peers.length-1}
                  location={initialLocation?{initial:initialLocation,books:publicBooks().map(book=>({slug:book.slug,title:book.title,chapters:[...book.chapters]})),portions:portions?.data??[]}:undefined}/>
                </div>}
              </header>
              <p className="mb-3 text-xs text-fg-secondary">{articleScopeLabel(selected,listing.books)}</p>
              {detail?.error||!doc?<StatusNotice tone="warning">This article could not be previewed.</StatusNotice>:
                <article className="min-w-0 space-y-3 leading-relaxed [overflow-wrap:anywhere]">
                  <ArticleProse node={doc}/>
                  {footnotes.length>0&&<details><DisclosureSummary>Footnotes ({footnotes.length})</DisclosureSummary><ol className="mt-2 grid gap-2">{footnotes.map(note=><li key={note.number} className="whitespace-pre-wrap text-sm"><span className="me-2 font-mono">{`{${note.number}}`}</span><FootnoteText body={note.body}/></li>)}</ol></details>}
                </article>}
            </>}
        </section>
      </div>}
  </main>;
}

export default function Page(props:Parameters<typeof ArticleManager>[0]){
  return <Suspense fallback={<PageLoading title="Articles" shape="split" />}><ArticleManager {...props}/></Suspense>;
}
