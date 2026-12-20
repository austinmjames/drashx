"use client";

import { Check, FileText, Filter, Link2, ListChecks, Plus, Search, Trash2, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { ARTICLE_FILTERS, filterExportArticles, type ArticleFilter, type ExportArticle } from "@/lib/export-article-selection";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring";
const panel = "min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5";
const button = `inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm hover:bg-md-surface-high ${focus}`;

export function ExportArticleSelection({articles, excluded, onChange, referencesComplete}:{
  articles:ExportArticle[]; excluded:string[]; onChange:(keys:string[])=>void; referencesComplete:boolean;
}) {
  const uid = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const fallback = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<ExportArticle[]>([]);
  const [warning,setWarning] = useState<ExportArticle[]>([]);
  const [query,setQuery] = useState("");
  const [availableFilter,setAvailableFilter] = useState<ArticleFilter>("all");
  const [selectedFilter,setSelectedFilter] = useState<ArticleFilter>("all");
  const excludedKeys = new Set(excluded);
  const selected = articles.filter(article=>!excludedKeys.has(article.key));
  const choices = filterExportArticles(articles,availableFilter,query);
  const chosen = filterExportArticles(selected,selectedFilter);
  const remove = (rows:ExportArticle[]) => onChange([...new Set([...excluded,...rows.map(row=>row.key)])]);

  function exclude(rows:ExportArticle[], opener:HTMLButtonElement) {
    trigger.current = opener;
    if (!referencesComplete || rows.some(row=>row.referenced)) {
      pendingRef.current = rows;
      setWarning(rows);
      dialog.current?.showModal();
    } else {
      remove(rows);
      requestAnimationFrame(()=>{ if (!opener.isConnected) fallback.current?.focus(); });
    }
  }
  const filter = (name:string, value:ArticleFilter, change:(value:ArticleFilter)=>void) => <label
    className="flex max-w-full items-center gap-1 rounded-lg border border-border-control bg-canvas ps-2 text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
    <Filter aria-hidden="true" className="size-4 shrink-0"/>
    <span className="sr-only">Filter {name} articles</span>
    <select className="dx-select-filter min-h-11 max-w-full rounded-e-lg bg-transparent text-sm text-fg-primary focus:outline-none"
      value={value} onChange={event=>change(event.target.value as ArticleFilter)}>
      {ARTICLE_FILTERS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
  </label>;
  const label = (article:ExportArticle) => <>
    <span className="min-w-0 flex-1 break-words text-start">
      <span className="block font-medium">{article.title}</span>
      <span className="block text-xs text-fg-secondary">{article.scope}{article.referenced ? <span className="sr-only"> · Referenced</span> : null}</span>
    </span>
    {article.referenced && <span title="Referenced"><Link2 aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/></span>}
  </>;
  if (!articles.length) return <p className="text-sm text-fg-secondary">This project doesn’t have any articles yet.</p>;
  return <>
    <p className="text-xs text-fg-secondary">All articles are selected by default. Only articles that match the export range are printed. References are checked across this project.</p>
    {!referencesComplete && <p className="text-sm text-fg-secondary">Some references couldn’t be checked. Review links before leaving articles out.</p>}
    <div className="grid min-w-0 items-start gap-3 md:grid-cols-2">
      <section className={panel} aria-labelledby={`${uid}-picker`}>
        <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
          <h4 id={`${uid}-picker`} className="flex items-center gap-2 text-sm font-semibold"><FileText aria-hidden="true" className="size-4"/> Article picker</h4>
          {filter("available",availableFilter,setAvailableFilter)}
        </div>
        <label className="mb-2 flex items-center gap-2 rounded-lg border border-border-control bg-canvas px-2.5 text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
          <Search aria-hidden="true" className="size-4 shrink-0"/><span className="sr-only">Find an article</span>
          <input ref={fallback} type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find an article"
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-fg-primary outline-none sm:text-sm"/>
        </label>
        {choices.length ? <ul className="max-h-[19rem] overflow-y-auto overscroll-contain p-0.5">{choices.map(article=>{
          const picked = !excludedKeys.has(article.key);
          return <li key={article.key}><button type="button" aria-pressed={picked} aria-label={`${article.title}, ${article.scope}`}
            title={picked?"Exclude from PDF":"Include in PDF"} className={`${button} w-full justify-start py-1.5 ${picked?"bg-md-secondary-container text-md-on-secondary-container":""}`}
            onClick={event=>picked?exclude([article],event.currentTarget):onChange(excluded.filter(key=>key!==article.key))}>
            {picked ? <Check aria-hidden="true" className="size-4 shrink-0"/> : <Plus aria-hidden="true" className="size-4 shrink-0"/>}
            {label(article)}
          </button></li>;
        })}</ul> : <p className="p-2 text-sm text-fg-secondary">No matching articles.</p>}
      </section>
      <section className={panel} aria-labelledby={`${uid}-selected`}>
        <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
          <h4 id={`${uid}-selected`} className="flex items-center gap-2 text-sm font-semibold"><ListChecks aria-hidden="true" className="size-4"/> Selected articles</h4>
          {filter("selected",selectedFilter,setSelectedFilter)}
        </div>
        <div className="flex items-center justify-between gap-1 px-1">
          <p role="status" className="text-xs text-fg-secondary">{selected.length} of {articles.length} selected</p>
          {selected.length ? <button type="button" className={button} onClick={event=>exclude(selected,event.currentTarget)}>
            <Trash2 aria-hidden="true" className="size-4"/> Clear all
          </button> : <button type="button" className={button} onClick={()=>onChange([])}>
            <Plus aria-hidden="true" className="size-4"/> Select all
          </button>}
        </div>
        {chosen.length ? <ul className="max-h-[19rem] divide-y divide-border-subtle overflow-y-auto overscroll-contain p-0.5">{chosen.map(article=>
          <li key={article.key} className="flex min-h-11 min-w-0 items-center gap-2 px-1 text-sm">
            {label(article)}
            <button type="button" className={button} title="Remove from export" aria-label={`Remove ${article.title} from export`}
              onClick={event=>exclude([article],event.currentTarget)}><X aria-hidden="true" className="size-4"/></button>
          </li>)}</ul> : <p className="p-2 text-sm text-fg-secondary">{selected.length?"No selected articles match this filter.":"No articles selected."}</p>}
      </section>
    </div>
    <dialog ref={dialog} aria-labelledby={`${uid}-warning`} aria-describedby={`${uid}-warning-copy`}
      className="fixed inset-0 m-auto w-[min(27rem,calc(100%-2rem))] rounded-2xl border border-border-control bg-surface p-5 text-fg-primary shadow-xl backdrop:bg-black/55"
      onClose={()=>{
        pendingRef.current=[];
        setWarning([]);
        requestAnimationFrame(()=> (trigger.current?.isConnected ? trigger.current : fallback.current)?.focus());
      }}>
      <h4 id={`${uid}-warning`} className="text-lg font-semibold">Leave {warning.length===1 ? "this article" : "these articles"} out?</h4>
      <p className="my-3 break-words text-sm text-fg-secondary" id={`${uid}-warning-copy`}>
        {warning.length===1 ? <><strong>{warning[0].title}</strong>{warning[0].referenced ? " is referenced elsewhere in this project." : " may be referenced elsewhere in this project."}</> :
          referencesComplete ? "Your selection includes articles referenced elsewhere in this project." : "Your selection may include articles referenced elsewhere in this project."}
        {" "}The PDF may still mention articles that it doesn’t include. Nothing is removed from the project.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus className={accountSecondaryButtonClass} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="button" className={accountButtonClass} onClick={()=>{remove(pendingRef.current);dialog.current?.close();}}>Leave out</button>
      </div>
    </dialog>
  </>;
}
