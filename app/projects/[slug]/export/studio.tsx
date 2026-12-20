"use client";

import { ExportCreditsFields } from "./credits-fields";
import { BookLayoutPreview } from "./book-layout-preview";
import { ExportBookSelection } from "./book-selection";
import type { BookChoiceNode } from "@/app/projects/new/project-book-taxonomy";
import { ExportArticleSelection } from "./article-selection";
import type { ExportArticle } from "@/lib/export-article-selection";
import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, ChevronDown, Download, Eye, FileText, Languages, PanelsTopLeft, Save, UsersRound, type LucideIcon } from "lucide-react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { HelpPopover } from "@/app/components/help-popover";
import { showActionToast } from "@/app/components/action-toast";
import { Skeleton } from "@/app/components/skeleton";
import { KDP_HARDCOVER_TRIMS } from "@/lib/print";
import { exportLastChapter, VERSE_NUMBERINGS, verseNumberingName, type VerseNumbering } from "@/lib/verse-numbering";
import { effectiveVerseLayout, VERSE_LAYOUTS, type ExportBook, type ExportOptions, type VerseLayout } from "@/lib/project-export-options";
import { displayExportBook, type ExportBookCoverage } from "@/lib/export-book-picker";
import { type ReaderNaming } from "@/lib/reader-names";
import { legacyExportCredits, parseExportCredits } from "@/lib/export-credits";
import type { ReactNode } from "react";

const input = "min-h-11 w-full min-w-0 rounded-lg border border-border-control bg-surface px-3 py-2 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
const button = `${accountSecondaryButtonClass} disabled:opacity-55`;
const primary = `${accountButtonClass} disabled:opacity-55`;
const keys = { title:"Title",subtitle:"Subtitle",edition:"Edition",year:"Year",copyrightHolder:"Copyright holder",isbn:"ISBN",rights:"Rights and acknowledgments" } as const;
const fields = "grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-3";
const field = "grid min-w-0 content-start gap-1 text-sm font-medium";
type Step = "books" | "articles" | "text" | "layout" | "pages" | "credits";
const flagLabels = [
  ["original","Original language"], ["translation","English translation and footnotes"],
  ["commentary","Commentary and footnotes"], ["annotatedOnly","Only verses with commentary"],
  ["sidenotes","Sidenotes"], ["front","Front matter"], ["back","Back matter"],
] as const;
type LayoutFlag = typeof flagLabels[number][0];
const layoutHelp: Partial<Record<LayoutFlag,string>> = {
  front:"Include saved opening pages, such as a preface. The title page, copyright page, and project articles keep their normal placement.",
  back:"Include saved closing pages, such as appendices, a glossary, bibliography, or acknowledgments.",
  sidenotes:"Include commentary marked as a sidenote. These print in a shaded box.",
};

function ExportSection({label, icon: Icon, detail, open, onToggle, children}:{
  label:string; icon:LucideIcon; detail?:string; open:boolean; onToggle:()=>void; children:ReactNode;
}) {
  const id = useId();
  return <section className="min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-md-surface-container">
    <h3>
      <button type="button" id={`${id}-header`} aria-expanded={open} aria-controls={id} onClick={onToggle}
        className="flex min-h-12 w-full min-w-0 items-center gap-3 px-3 py-2.5 text-start font-semibold hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
        <Icon aria-hidden="true" className="size-[18px] shrink-0 text-md-primary"/>
        <span className="min-w-0 flex-1">{label}</span>
        {detail && <span className="text-xs font-normal text-fg-secondary">{detail}</span>}
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${open?"rotate-180":""}`} />
      </button>
    </h3>
    <div id={id} aria-labelledby={`${id}-header`} role="region" hidden={!open}>
      <div className="grid min-w-0 gap-3 border-t border-border-subtle bg-canvas p-3">{children}</div>
    </div>
  </section>;
}
type Preview = { url?: string; filename?: string; count: number; warning?: string; notices: string[]; settings: string };

export function ExportStudio({options, books, projectNumbering, taxonomy, coverage, readerNaming, canEdit, endpoint, articlePicker}: {
  options:ExportOptions; books:(ExportBook & {slug:string})[]; projectNumbering:VerseNumbering;
  taxonomy:BookChoiceNode[]; coverage:ExportBookCoverage|null; readerNaming:ReaderNaming; canEdit:boolean; endpoint:string; articlePicker?:{rows:ExportArticle[];referencesComplete:boolean}|null;
}) {
  const numberingId = useId();
  const placementId = useId();
  const [values,setValues] = useState(options);
  const [active, setActive] = useState<Step | null>("books");
  const selectedArticleCount = articlePicker?.rows.filter(article=>!values.excludedArticles?.includes(article.key)).length;
  const bothLanguages = values.original && values.translation;
  const verseLayout = effectiveVerseLayout(values);
  const facing = verseLayout==="original-left"||verseLayout==="translation-left";
  const naming = values.bookNaming ?? readerNaming;
  const credits = values.credits ?? legacyExportCredits(values.fields);
  const validCredits = parseExportCredits(credits) !== null;
  const [preview,setPreview] = useState<Preview>();
  const [pending,setPending] = useState<"save"|"preview">();
  const [message,setMessage] = useState("");
  const urlRef = useRef<string|undefined>(undefined);
  const requestRef = useRef<AbortController|undefined>(undefined);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); requestRef.current?.abort(); },[]);
  const book = books.find(b => b.id === values.book);
  const selectedLanguage = values.range==="project" ? new Set(books.filter(item=>values.bookIds.includes(item.id)).map(item=>item.language)) : new Set(book?[book.language]:[]);
  const originalDirection = selectedLanguage.size>0&&[...selectedLanguage].every(language=>["he","ar","fa","ur","yi"].includes(language.split("-")[0])) ? "rtl" : "ltr";
  const effectiveNumbering = !values.numbering || values.numbering === "project" ? projectNumbering : values.numbering;
  const maxChapter = book ? exportLastChapter(effectiveNumbering, book.osis ?? "", book.chapterCount) : 0;
  const validContent = values.original || values.translation || values.commentary;
  const validRange = values.range === "project" ? values.bookIds.length > 0 : Boolean(book && (values.range !== "chapters" || (values.start >= 1 && values.end >= values.start && values.end <= maxChapter)));
  const current = preview?.settings === JSON.stringify(values);
  const set = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setValues(before => ({...before,[key]:value}));
    setMessage("");
  };
  async function request(intent: "save"|"preview") {
    if (!validContent || !validRange || !validCredits || requestRef.current) return;
    setPending(intent); setMessage("");
    const settings = JSON.stringify(values);
    const controller = new AbortController();
    requestRef.current = controller;
    function fail(text: string) {
      setMessage(text);
      if (intent === "save") showActionToast(text, "error");
    }
    try {
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({intent,options:values}),signal:controller.signal});
      if (response.headers.get("content-type")?.startsWith("application/pdf")) {
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(await response.blob());
        const warning = response.headers.get("X-DrashX-KDP-Warning");
        const filename = /filename="([a-z0-9-]+\.pdf)"/i.exec(response.headers.get("Content-Disposition") ?? "")?.[1];
        setPreview({url:urlRef.current,filename,warning:warning ? decodeURIComponent(warning) : undefined,count:Number(response.headers.get("X-DrashX-Pages")),notices:JSON.parse(decodeURIComponent(response.headers.get("X-DrashX-Export-Notices") ?? "[]")),settings});
        return;
      }
      const result = await response.json();
      if (!response.ok) { fail(result.error || "The request failed."); return; }
      if (intent === "save") { showActionToast("Project defaults saved."); return; }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = undefined;
      setPreview({count:result.pageCount,warning:result.warning,notices:result.notices ?? [],settings});
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) fail("The request did not finish. Try again.");
    } finally {
      if (requestRef.current === controller) requestRef.current = undefined;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }
  const show = (step: Step) => () => setActive(previous=>previous===step?null:step);
  return <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
    <section aria-labelledby="export-settings" className="flex min-w-0 flex-col gap-4">
      <h2 id="export-settings" className="text-xl font-semibold">Book setup</h2>
      <fieldset disabled={!!pending} aria-busy={pending === "save"} className="grid min-w-0 gap-2">
        <ExportSection label="Books to export" icon={BookOpen} detail={values.range==="project"?`${values.bookIds.length} selected`:undefined} open={active==="books"} onToggle={show("books")}>
          <div className={fields}>
            <label className={field}>Export range
              <select className={input} value={values.range} onChange={e=>set("range",e.target.value as ExportOptions["range"])}>
                <option value="project">Selected books</option><option value="book">One book</option><option value="chapters">Chapter range</option>
              </select>
            </label>
            <label className={field}>Book names
              <select className={input} value={values.bookNaming??"reader"} onChange={event=>{
                const value=event.target.value as ReaderNaming | "reader";
                set("bookNaming",value==="reader"?undefined:value);
              }}>
                <option value="reader">Use reader settings</option>
                <option value="christian">Christian · Old Testament</option>
                <option value="jewish">Jewish · Tanakh</option>
                <option value="neutral">Neutral · Hebrew Bible</option>
              </select>
            </label>
            {values.range !== "project" && <label className={field}>Book
              <select className={input} value={book?.id??0} onChange={e=>{const id=Number(e.target.value);setValues(v=>({...v,book:id,start:1,end:1}));setMessage("");}}>
                <option value={0}>Choose a book</option>
                {books.map(b=><option key={b.id} value={b.id}>{displayExportBook(b,naming)}</option>)}
              </select>
            </label>}
            {values.range === "chapters" && book && <>
              <label className={field}>First chapter<input className={input} type="number" min="1" max={maxChapter} value={values.start||""} onChange={e=>set("start",Number(e.target.value))}/></label>
              <label className={field}>Last chapter<input className={input} type="number" min="1" max={maxChapter} value={values.end||""} onChange={e=>set("end",Number(e.target.value))}/></label>
            </>}
          </div>
          {values.range === "project" && <ExportBookSelection roots={taxonomy} books={books} coverage={coverage} naming={naming} ids={values.bookIds} onChange={ids=>set("bookIds",ids)}/>}
        </ExportSection>
        <ExportSection label="Articles to export" icon={FileText} detail={selectedArticleCount!==undefined?`${selectedArticleCount} selected`:undefined} open={active==="articles"} onToggle={show("articles")}>
          {articlePicker ? <ExportArticleSelection articles={articlePicker.rows} referencesComplete={articlePicker.referencesComplete}
            excluded={values.excludedArticles??[]} onChange={keys=>set("excludedArticles",keys.length?keys:undefined)}/> :
            <p className="text-sm text-fg-secondary">Articles couldn’t be loaded. Reload this page to change which articles export.</p>}
        </ExportSection>
        <ExportSection label="Text settings" icon={Languages} open={active==="text"} onToggle={show("text")}>
          <div className={fields}>
            <div className={field}>
              <label htmlFor={numberingId}>Verse numbering</label>
              <select id={numberingId} className={input} value={values.numbering??"project"} aria-describedby={`${numberingId}-help`}
                onChange={event=>set("numbering",event.target.value as ExportOptions["numbering"])}>
                <option value="project">Use project setting</option>
                {VERSE_NUMBERINGS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <span id={`${numberingId}-help`} className="text-xs font-normal text-fg-secondary">Project: {verseNumberingName(projectNumbering)}. Chapter ranges follow this setting.</span>
            </div>
            {selectedArticleCount !== 0 && <label className={field}>Article placement
              <select className={input} value={values.articlePlacement} aria-describedby="article-placement-help"
                onChange={e=>set("articlePlacement",e.target.value==="separate"?"separate":"inline")}>
                <option value="inline">Inline with chapter text</option><option value="separate">Separate pages</option>
              </select>
              <small id="article-placement-help" className="font-normal text-fg-secondary">Project articles stay in the front matter.</small>
            </label>}
          </div>
        </ExportSection>
        <ExportSection label="Book Layout" icon={PanelsTopLeft} open={active==="layout"} onToggle={show("layout")}>
          {bothLanguages && <div className={`${field} sm:max-w-md`}>
            <label htmlFor={placementId}>Language placement</label>
            <select id={placementId} aria-describedby={facing?`${placementId}-help`:undefined} className={input} value={verseLayout} onChange={e=>{
              const chosen=e.target.value as VerseLayout;
              setValues(before=>({...before,verseLayout:chosen,verseColumns:chosen==="parallel"?2:1}));
              setMessage("");
            }}>
              {VERSE_LAYOUTS.map(layout=><option key={layout.value} value={layout.value}>{layout.label}</option>)}
            </select>
            {facing && <small id={`${placementId}-help`} className="font-normal text-fg-secondary">The two languages share the same passage across facing pages. Enabled commentary, footnotes, and sidenotes print on both pages.</small>}
          </div>}
          <BookLayoutPreview original={values.original} translation={values.translation} commentary={values.commentary}
            front={values.front} back={values.back} appendix={values.back}
            sidenotes={values.commentary&&values.sidenotes} commentaryColumns={values.commentaryColumns}
            footnoteColumns={values.footnoteColumns} verseLayout={verseLayout} originalDirection={originalDirection}/>
          <div className={fields}>
            {flagLabels.filter(([key])=>values.commentary || (key!=="annotatedOnly"&&key!=="sidenotes")).map(([key,label])=>{
              const help=layoutHelp[key];
              return <div key={key} className="min-w-0">
                <div className="flex min-w-0 items-center gap-1">
                  <label className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
                    <input className="size-5 shrink-0 accent-md-primary" type="checkbox" checked={values[key]} onChange={e=>set(key,e.target.checked)}/>{label}
                  </label>
                  {help && <HelpPopover label={`About ${label.toLowerCase()}`}>{help}</HelpPopover>}
                </div>
              </div>;
            })}
          </div>
          <div className={fields}>
            <label className={field}>Trim size
              <select className={input} value={values.trim} onChange={e=>set("trim",Number(e.target.value))}>
                {KDP_HARDCOVER_TRIMS.map((trim,i)=><option key={i} value={i}>{trim.widthIn} × {trim.heightIn} in</option>)}
              </select>
            </label>
            <label className={field}>No-bleed margins
              <select className={input} value={values.margins} onChange={e=>set("margins",e.target.value as ExportOptions["margins"])}>
                <option value="standard">Standard</option><option value="minimal">Minimal</option>
              </select>
            </label>
            {values.commentary&&<label className={field}>Commentary columns
              <select className={input} value={values.commentaryColumns} onChange={e=>set("commentaryColumns",Number(e.target.value) as 1|2)}>
                <option value={1}>One</option><option value={2}>Two</option>
              </select>
            </label>}
            {(values.translation||values.commentary||values.front||values.back)&&<label className={field}>Footnote columns
              <select className={input} value={values.footnoteColumns} onChange={e=>set("footnoteColumns",Number(e.target.value) as 1|2)}>
                <option value={1}>One</option><option value={2}>Two</option>
              </select>
            </label>}
          </div>
        </ExportSection>
        <ExportSection label="Title and copyright" icon={FileText} open={active==="pages"} onToggle={show("pages")}>
          <div className={fields}>
            {(Object.keys(keys) as (keyof typeof keys)[]).filter(key=>key!=="rights").map(key=><label className={field} key={key}>{keys[key]}
              <input className={input} value={values.fields[key]} maxLength={250} onChange={e=>set("fields",{...values.fields,[key]:e.target.value})}/>
            </label>)}
          </div>
          <label className={field}>{keys.rights}
            <textarea className={input} rows={3} value={values.fields.rights} maxLength={2000} onChange={e=>set("fields",{...values.fields,rights:e.target.value})}/>
          </label>
        </ExportSection>
        <ExportSection label="Credits" icon={UsersRound} detail={credits.length?`${credits.length} added`:undefined} open={active==="credits"} onToggle={show("credits")}>
          <ExportCreditsFields credits={credits} onChange={rows=>set("credits",rows)}/>
        </ExportSection>
      </fieldset>
      {!validContent && <p role="status">Turn on at least one content option.</p>}
      {!validRange && <p role="status">{values.range==="project"?"Choose the books you want to export.":!book?"Choose a book to export.":"Enter a valid first and last chapter."}</p>}
      {!validCredits && <p role="status">Complete or remove unfinished credits before building your PDF.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={!!pending||!validContent||!validRange||!validCredits} onClick={()=>void request("preview")}><Eye size={16} aria-hidden/>{pending==="preview"?"Building preview…":"Build preview"}</button>
        {canEdit && <button type="button" className={button} disabled={!!pending||!validContent||!validRange||!validCredits} onClick={()=>void request("save")}><Save size={16} aria-hidden/>{pending==="save"?"Saving defaults…":"Save defaults"}</button>}
      </div>
      {message && <p aria-live="polite" className="text-sm text-fg-secondary">{message}</p>}
    </section>
    <section aria-labelledby="export-preview" className="min-w-0 self-start rounded-2xl border border-border-subtle bg-surface p-4 xl:sticky xl:top-[calc(var(--site-header-height,5rem)+1rem)]" aria-busy={pending==="preview"}>
      <h2 id="export-preview" className="mb-4 text-xl font-semibold">PDF preview</h2>
      {pending === "preview" ? <><p role="status" className="sr-only">Building a print preview.</p><Skeleton className="h-24 w-full md:h-80"/></> :
        !current ? <p className="text-fg-secondary">{preview ? "Settings changed. Build a new preview to update the page count." : "Build the preview to check the page count and download the PDF."}</p> :
        <div className="grid gap-3">
          <p>{preview.count} {preview.count === 1 ? "page" : "pages"}</p>
          {preview.warning && <p role="status" className="rounded-xl border border-border-control p-3">{preview.warning}</p>}
          {preview.notices.map(notice=><p key={notice} className="text-fg-secondary">{notice}</p>)}
          {preview.url && <>
            <a className={`${button} w-fit`} href={preview.url} download={preview.filename ?? (preview.warning ? "drashx-print.pdf" : "drashx-kdp-hardcover.pdf")}><Download size={16} aria-hidden/>{preview.warning ? "Download standard PDF" : "Download KDP hardcover PDF"}</a>
            <iframe src={preview.url} className="hidden h-[62vh] w-full rounded-xl border border-border-control md:block" title={preview.warning ? "Standard PDF preview" : "KDP hardcover print preview"}/>
          </>}
        </div>}
    </section>
  </div>;
}
