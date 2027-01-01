"use client";

import { countEvent } from "@/lib/analytics-tag";
import { StatusLine } from "@/app/components/status-line";
import { ButtonProgress } from "@/app/components/button-progress";
import { ExportCreditsFields } from "./credits-fields";
import { LayoutTemplates } from "./layout-templates";
import { EditionRecords } from "./edition-records";
import { stylesOffered } from "@/lib/source-formatting";
import { textDirection, type LayoutTemplate, type ProjectDocument } from "@/lib/project-tools";
import type { RecordedEdition } from "@/lib/project-tools-server";
import { SelectMenu } from "@/app/components/select-menu";
import { ExportLanguageLayout } from "./language-layout-controls";
import { BookLayoutPreview } from "./book-layout-preview";
import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { ExportOutline } from "./export-outline";
import { ExportBookSelection } from "./book-selection";
import type { BookChoiceNode } from "@/app/projects/new/project-book-taxonomy";
import { ExportArticleSelection } from "./article-selection";
import type { ExportArticle } from "@/lib/export-article-selection";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, BookOpen, ChevronDown, Download, ExternalLink, Eye, FileText, Languages, LibraryBig, ListTree, PanelsTopLeft, Check, UsersRound, type LucideIcon } from "lucide-react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { ParagraphStyles } from "./paragraph-styles";
import { Segmented } from "@/app/components/segmented";
import { HelpPopover } from "@/app/components/help-popover";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { ExportNotice } from "./preflight-notice";
import { isPreflightNotice, type PreflightNotice } from "@/lib/export-problem";
import { Skeleton } from "@/app/components/skeleton";
import { freePdfOptions, pdfAllowanceHeader, pdfAllowanceText, readPdfAllowance, type PdfAllowance } from "@/lib/pdf-export-limit";
import Link from "next/link";
import { KDP_HARDCOVER_TRIMS } from "@/lib/print";
import { exportLastChapter, VERSE_NUMBERINGS, verseNumberingName, type VerseNumbering } from "@/lib/verse-numbering";
import { effectiveVerseLayout, inlineAnnotatedScripture, verseRangeInOrder, type ExportBook, type ExportOptions } from "@/lib/project-export-options";
import { displayExportBook, type ExportBookCoverage } from "@/lib/export-book-picker";
import { type ReaderNaming } from "@/lib/reader-names";
import {type CreditCatalog,removeContributorCredit,restoreContributorCredits} from "@/lib/publication-credits";
import { legacyExportCredits, parseExportCredits } from "@/lib/export-credits";
import { inputClass } from "@/app/components/form-field";
import type { ReactNode } from "react";

const button = accountSecondaryButtonClass;
const primary = accountButtonClass;
const keys = { title:"Title",subtitle:"Subtitle",edition:"Edition",year:"Year",copyrightHolder:"Copyright holder",isbn:"ISBN",rights:"Rights and acknowledgments" } as const;
const fields = "grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-3";
const field = "grid min-w-0 content-start gap-1 text-sm font-medium";
type Step = "editions" | "books" | "articles" | "text" | "layout" | "contents" | "pages" | "credits";
const flagLabels = [
  ["commentary","Commentary and footnotes"],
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
        <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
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
export type ExportTools = { project:number; layouts:ProjectDocument<LayoutTemplate>|null; editions:RecordedEdition[]|null; canRecord:boolean };
type FileReport = { format: FileFormat; warnings: PreflightNotice[]; settings: string };
type Preview = { url?: string; filename?: string; count: number; warning?: string; notices: string[]; warnings: PreflightNotice[]; settings: string };

const fileFormats = { docx: "Word", epub: "EPUB", usfm: "USFM", usx: "USX" } as const;
type FileFormat = keyof typeof fileFormats;
const printsCredits = (format: FileFormat) => format === "docx" || format === "epub";
export function ExportStudio({options, books, projectNumbering, taxonomy, coverage, readerNaming, projectNamingInherited=false, canEdit, endpoint, articlePicker,creditCatalog,researchPicker:savedResearch=[],isOwner=true,tools=null,pdfAllowance=null}: {pdfAllowance?:PdfAllowance|null;
  options:ExportOptions; books:(ExportBook & {slug:string})[]; projectNumbering:VerseNumbering;
  taxonomy:BookChoiceNode[]; coverage:ExportBookCoverage|null; readerNaming:ReaderNaming; projectNamingInherited?:boolean; canEdit:boolean; endpoint:string; articlePicker?:{rows:ExportArticle[];referencesComplete:boolean}|null;creditCatalog?:CreditCatalog|null;researchPicker?:{key:string;title:string;kind:"map"|"timeline"}[];isOwner?:boolean;tools?:ExportTools|null;
}) {
  const numberingId = useId();
  const [values,setValues] = useState(options);
  const [editionCount,setEditionCount] = useState(tools?.editions?.length ?? 0);
  const [active, setActive] = useState<Step | null>("books");
  const selectedArticleCount = articlePicker?.rows.filter(article=>!values.excludedArticles?.includes(article.key)).length;
  const verseLayout = effectiveVerseLayout(values);
  const inlinePassages=inlineAnnotatedScripture(values);
  const naming = values.bookNaming ?? readerNaming;
  // The display and generated files use the same snapshot; a saved inherited setting stays unset.
  const [allowance,setAllowance] = useState(pdfAllowance);
  // #806: a limited PDF has one size and its own credit. The project's saved choices stay as they are.
  const outputSettings = {...(allowance?freePdfOptions(values):values),bookNaming:naming};
  const credits = values.credits ?? legacyExportCredits(values.fields);
  const validCredits = parseExportCredits(credits) !== null;
  const pendingCredit=credits.some(row=>row.contributorId&&!row.name);
  const printCreditsReady=validCredits&&!pendingCredit&&!creditCatalog?.unavailable;
  const canManageCredits=!(creditCatalog?.enabled||credits.some(c=>c.contributorId))||isOwner;
  const [preview,setPreview] = useState<Preview>();
  const [pending,setPending] = useState<"save"|"preview"|"pdf"|FileFormat>();
  const [message,setMessage] = useState("");
  // Where to fix a blocked export, and maps or timelines deleted since this page opened.
  const [problem,setProblem] = useState<PreflightNotice>();
  const [report,setReport] = useState<FileReport>();
  const [gone,setGone] = useState<string[]>([]);
  const researchPicker = savedResearch.filter(item=>!gone.includes(item.key));
  const missingResearch = !!values.researchArtifacts?.some(key=>!researchPicker.some(item=>item.key===key));
  const removeMissingResearch = () => { set("researchArtifacts",(values.researchArtifacts??[]).filter(key=>researchPicker.some(item=>item.key===key))); setProblem(undefined); };
  function refuse(result: {error?:string;places?:unknown;more?:unknown;unavailable?:unknown}, fallback: string) {
    if (Array.isArray(result.unavailable)) setGone(result.unavailable.filter(key=>typeof key==="string"));
    const next = {text:result.error||fallback,places:result.places,more:result.more};
    if ((result.places||result.unavailable) && isPreflightNotice(next)) setProblem(next); else setMessage(next.text);
  }
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const urlRef = useRef<string|undefined>(undefined);
  const requestRef = useRef<AbortController|undefined>(undefined);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); requestRef.current?.abort(); },[]);
  const book = books.find(b => b.id === values.book);
  const selectedLanguage = values.range==="project" ? new Set(books.filter(item=>values.bookIds.includes(item.id)).map(item=>item.language)) : new Set(book?[book.language]:[]);
  const originalDirection = selectedLanguage.size>0&&[...selectedLanguage].every(language=>textDirection(language)==="rtl") ? "rtl" : "ltr";
  const effectiveNumbering = !values.numbering || values.numbering === "project" ? projectNumbering : values.numbering;
  const maxChapter = book ? exportLastChapter(effectiveNumbering, book.osis ?? "", book.chapterCount) : 0;
  const validContent = values.original || values.translation || values.commentary;
  const validRange = values.range === "project" ? values.bookIds.length > 0 : Boolean(book && (values.range !== "chapters" || (values.start >= 1 && values.end >= values.start && values.end <= maxChapter && verseRangeInOrder(values))));
  const current = preview?.settings === JSON.stringify(outputSettings);
  const previewReady = current && pending !== "preview";
  function goToPreview() {
    const heading = previewHeading.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }
  const set = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setValues(before => ({...before,[key]:value}));
    setMessage(""); setProblem(undefined);
  };
  // USFM and USX hold the translation only. Word and EPUB use the same authorized content; the response is a file, not a preview.
  async function download(format: FileFormat) {
    if (!validContent || !validRange || printsCredits(format) && !printCreditsReady || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(format); setMessage(""); setProblem(undefined); setReport(undefined);
    try {
      countEvent("export_started");
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({intent:format,options:outputSettings}),signal:controller.signal});
      if (!response.ok) { refuse(await response.json(),"The file could not be built."); return; }
      const checks: unknown = JSON.parse(decodeURIComponent(response.headers.get("X-DrashX-Export-Warnings") ?? "[]"));
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="([a-z0-9-]+\.(?:docx|epub|usfm|usx|zip))"/i.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? `drashx.${format}`;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60_000);
      showActionToast(`${fileFormats[format]} file ready.`);
      if (Array.isArray(checks) && checks.length && checks.every(isPreflightNotice)) setReport({format,warnings:checks,settings:JSON.stringify(outputSettings)});
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setMessage("The file did not finish. Try again.");
    } finally {
      if (requestRef.current === controller) requestRef.current = undefined;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }
  // With a monthly limit the preview is marked, and the finished file is built and counted only when it is asked for.
  async function downloadPdf() {
    if (!current || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending("pdf"); setMessage(""); setProblem(undefined);
    try {
      countEvent("export_started");
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({intent:"pdf",options:outputSettings}),signal:controller.signal});
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf")) {
        const result = await response.json();
        const left = readPdfAllowance(JSON.stringify(result.allowance ?? null));
        if (left) { setAllowance(left); showActionToast("No PDF exports left this month.","error"); } else refuse(result,"The PDF could not be built.");
        return;
      }
      const left = readPdfAllowance(response.headers.get(pdfAllowanceHeader));
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="([a-z0-9-]+\.pdf)"/i.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "drashx.pdf";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60_000);
      if (left) setAllowance(left);
      showActionToast("PDF file ready.");
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setMessage("The PDF did not finish. Try again. The same book is never counted twice.");
    } finally {
      if (requestRef.current === controller) requestRef.current = undefined;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }
  async function request(intent: "save"|"preview") {
    if (!validContent || !validRange || !validCredits || creditCatalog?.unavailable || intent==="preview"&&!printCreditsReady || requestRef.current) return;
    setPending(intent); setMessage(""); setProblem(undefined); setReport(undefined);
    const settings = JSON.stringify(outputSettings);
    const controller = new AbortController();
    requestRef.current = controller;
    // A new proof may reflect changed manuscript content even when settings are identical.
    // Never expose a previous download while rebuilding, or after a failed rebuild.
    if (intent === "preview") {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = undefined;
      setPreview(undefined);
    }
    function fail(text: string) {
      // Single inline error surface avoids duplicating persistent error toast + inline text (#429 / #332).
      setMessage(text);
    }
    try {
      if (intent === "preview") countEvent("export_started");
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({intent,options:intent==="save"?values:outputSettings}),signal:controller.signal});
      if (response.ok && intent === "preview" && response.headers.get("content-type")?.startsWith("application/pdf")) {
        const warning = response.headers.get("X-DrashX-KDP-Warning");
        const filename = /filename="([a-z0-9-]+\.pdf)"/i.exec(response.headers.get("Content-Disposition") ?? "")?.[1];
        const count = Number(response.headers.get("X-DrashX-Pages"));
        const notices = JSON.parse(decodeURIComponent(response.headers.get("X-DrashX-Export-Notices") ?? "[]"));
        const warnings = JSON.parse(decodeURIComponent(response.headers.get("X-DrashX-Export-Warnings") ?? "[]"));
        if (!Number.isSafeInteger(count) || count < 1 || !Array.isArray(notices) || !Array.isArray(warnings) || !notices.every(text=>typeof text === "string") || !warnings.every(isPreflightNotice)) throw new Error("Invalid PDF details");
        const warningText = warning ? decodeURIComponent(warning) : undefined;
        const blob = await response.blob();
        if (controller.signal.aborted || requestRef.current !== controller) return;
        if (!blob.size) throw new Error("Empty PDF");
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setPreview({url,filename,warning:warningText,count,notices,warnings,settings});
        return;
      }
      const result = await response.json();
      if (controller.signal.aborted || requestRef.current !== controller) return;
      if (!response.ok) { refuse(result,"The request failed."); return; }
      if (intent === "save") { showActionToast("Project defaults saved."); return; }
      if (!Number.isSafeInteger(result.pageCount) || result.pageCount < 1) throw new Error("Invalid preview details");
      setPreview({count:result.pageCount,warning:result.warning,notices:result.notices ?? [],warnings:result.warnings ?? [],settings});
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) fail("The request did not finish. Try again.");
    } finally {
      if (requestRef.current === controller) requestRef.current = undefined;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }
  const backMatterCount = [values.contentsPage,values.referenceIndex,values.subjectTerms?.trim(),values.authorTerms?.trim(),values.bibliography].filter(Boolean).length;
  const show = (step: Step) => () => setActive(previous=>previous===step?null:step);
  return <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
    <section aria-labelledby="export-settings" className="flex min-w-0 flex-col gap-4">
      <h2 id="export-settings" className="text-xl font-semibold">Book setup</h2>
      <WritingScopeNotice kind="export" />
      <fieldset disabled={!!pending} aria-busy={pending === "save"} className="grid min-w-0 gap-2">
        <ExportSection label="Books to export" icon={BookOpen} detail={values.range==="project"?`${values.bookIds.length} selected`:undefined} open={active==="books"} onToggle={show("books")}>
          <div className={fields}>
            <div className={field}><span>Export range</span>
              <SelectMenu fullWidth label="Export range" value={values.range}
                options={[{value:"project",label:"Selected books"},{value:"book",label:"One book"},{value:"chapters",label:"Chapter range"}] as const}
                onChange={value=>set("range",value)}/>
            </div>
            <div className={field}><span>Book names</span>
              <SelectMenu fullWidth label="Book names" value={values.bookNaming??"reader"}
                options={[{value:"reader",label:projectNamingInherited?"Use project religion":"Use reader settings"},{value:"christian",label:"Christian · Old Testament"},{value:"jewish",label:"Jewish · Tanakh"},{value:"neutral",label:"Neutral · Hebrew Bible"}] as const}
                onChange={value=>set("bookNaming",value==="reader"?undefined:value)}/>
            </div>
            {values.range !== "project" && <div className={field}><span>Book</span>
              <SelectMenu fullWidth label="Book" value={String(book?.id??0)}
                options={[{value:"0",label:"Choose a book"},...books.map(b=>({value:String(b.id),label:displayExportBook(b,naming)}))]}
                onChange={value=>{setValues(v=>({...v,book:Number(value),start:1,end:1,startVerse:undefined,endVerse:undefined}));setMessage("");}}/>
            </div>}
            {values.range === "chapters" && book && <div className="col-span-full grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
              <label className={field}>First chapter<input className={inputClass} type="number" min="1" max={maxChapter} value={values.start||""} onChange={e=>set("start",Number(e.target.value))}/></label>
              <label className={field}>First verse<input className={inputClass} type="number" min="1" max="999" placeholder="First" value={values.startVerse??""} onChange={e=>set("startVerse",Number(e.target.value)||undefined)}/></label>
              <label className={field}>Last chapter<input className={inputClass} type="number" min="1" max={maxChapter} value={values.end||""} onChange={e=>set("end",Number(e.target.value))}/></label>
              <label className={field}>Last verse<input className={inputClass} type="number" min="1" max="999" placeholder="Last" value={values.endVerse??""} onChange={e=>set("endVerse",Number(e.target.value)||undefined)}/></label>
            </div>}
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
              <span>Verse numbering</span>
              <SelectMenu fullWidth label="Verse numbering" value={values.numbering??"project"} descriptionId={`${numberingId}-help`}
                options={[{value:"project",label:"Use project setting"},...VERSE_NUMBERINGS] as const}
                onChange={value=>set("numbering",value)}/>
              <span id={`${numberingId}-help`} className="text-xs font-normal text-fg-secondary">Project: {verseNumberingName(projectNumbering)}. Chapter ranges follow this setting.</span>
            </div>
            {selectedArticleCount !== 0 && <div className={field}><span>Article placement</span>
              <SelectMenu fullWidth label="Article placement" value={values.articlePlacement} descriptionId="article-placement-help"
                options={[{value:"inline",label:"Inline with chapter text"},{value:"separate",label:"Separate pages"}] as const}
                onChange={value=>set("articlePlacement",value)}/>
              <small id="article-placement-help" className="font-normal text-fg-secondary">Project articles go before the first book, or after the last one if placed at the end.</small>
            </div>}
          </div>
        </ExportSection>
        <ExportSection label="Book Layout" icon={PanelsTopLeft} open={active==="layout"} onToggle={show("layout")}>
          {tools&&<LayoutTemplates project={tools.project} initial={tools.layouts} values={values} onApply={next=>{setValues(next);setMessage("");}}/>}
          <BookLayoutPreview original={values.original} translation={values.translation} commentary={values.commentary}
            front={values.front} back={values.back} appendix={values.back}
            sidenotes={values.commentary&&values.sidenotes} commentaryColumns={values.commentaryColumns}
            footnoteColumns={values.footnoteColumns} verseLayout={verseLayout} originalDirection={originalDirection} inlinePassages={inlinePassages}/>
          <ExportLanguageLayout original={values.original} translation={values.translation} commentary={values.commentary} layout={verseLayout} inlinePassages={inlinePassages}
            onTextChange={(original,translation)=>{setValues(before=>({...before,original,translation}));setMessage("");}}
            onLayoutChange={chosen=>{setValues(before=>({...before,verseLayout:chosen,verseColumns:chosen==="parallel"?2:1}));setMessage("");}}/>
          {values.commentary&&(values.original||values.translation)&&<Segmented label="Verses to include" value={values.annotatedOnly?"annotated":"full"} options={[{value:"full",label:"Full text"},{value:"annotated",label:"Only text with commentary"}] as const}
              onChange={value=>set("annotatedOnly",value==="annotated")}
              labelAccessory={<HelpPopover label="About verses to include">Full text includes every verse in the selected range. Only text with commentary puts the relevant passage in an inline quotation with divider lines, followed by its commentary. Unannotated passages are omitted. When both languages are selected, they appear together in each quotation rather than on facing pages.</HelpPopover>}/>}
          <div className={fields}>
            {flagLabels.filter(([key])=>values.commentary || key!=="sidenotes").map(([key,label])=>{
              const help=layoutHelp[key];
              return <div key={key} className="min-w-0">
                <div className="flex min-w-0 items-center gap-1">
                  <label className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
                    <input className="size-5 shrink-0" type="checkbox" checked={values[key]} onChange={e=>set(key,e.target.checked)}/>{label}
                  </label>
                  {help && <HelpPopover label={`About ${label.toLowerCase()}`}>{help}</HelpPopover>}
                </div>
              </div>;
            })}
          </div>
          {(researchPicker.length>0||!!values.researchArtifacts?.length)&&<fieldset className="grid min-w-0 gap-1 rounded-2xl bg-md-surface-container p-3">
            <legend className="px-2 text-sm font-medium">Maps and timelines</legend>
            <p className="text-xs text-fg-secondary">Printed at the back of the book.</p>
            {researchPicker.map(item=><label key={item.key} className="flex min-h-11 items-center gap-2 text-sm"><input className="size-5 shrink-0" type="checkbox" checked={values.researchArtifacts?.includes(item.key)??false} onChange={event=>set("researchArtifacts",event.target.checked?[...new Set([...(values.researchArtifacts??[]),item.key])]:values.researchArtifacts?.filter(key=>key!==item.key)??[])}/><span className="min-w-0 wrap-anywhere"><bdi>{item.title}</bdi> <span className="text-xs text-fg-secondary">{item.kind==="map"?"Map":"Timeline"}</span></span></label>)}
            <div className={fields}>
              {values.researchArtifacts?.some(key=>key.startsWith("map:"))&&<div className={field}><span>Map size</span>
                <SelectMenu fullWidth label="Map size" value={values.researchMapSize??"half"}
                  options={[{value:"half",label:"Half page"},{value:"page",label:"Full page"},{value:"sideways",label:"Full page, sideways"}] as const}
                  onChange={value=>set("researchMapSize",value==="half"?undefined:value)}/>
              </div>}
              {values.researchArtifacts?.some(key=>key.startsWith("timeline:"))&&<div className={field}><span>Timeline detail</span>
                <SelectMenu fullWidth label="Timeline detail" value={values.researchTimelineDetail??"titles"}
                  options={[{value:"titles",label:"Titles and dates"},{value:"full",label:"Full details"}] as const}
                  onChange={value=>set("researchTimelineDetail",value==="full"?value:undefined)}/>
              </div>}
            </div>
            {missingResearch&&<button type="button" className={button} onClick={removeMissingResearch}>Remove unavailable selections</button>}
          </fieldset>}
          <div className={fields}>
            <div className={field}><span>Trim size</span>
              {allowance?<p className="flex min-h-11 items-center font-normal">{KDP_HARDCOVER_TRIMS[outputSettings.trim].widthIn} × {KDP_HARDCOVER_TRIMS[outputSettings.trim].heightIn} in. Pro adds other sizes.</p>:
              <SelectMenu fullWidth label="Trim size" value={String(values.trim)}
                options={KDP_HARDCOVER_TRIMS.map((trim,i)=>({value:String(i),label:`${trim.widthIn} × ${trim.heightIn} in`}))}
                onChange={value=>set("trim",Number(value))}/>}
            </div>
            <div className={field}><span>No-bleed margins</span>
              <SelectMenu fullWidth label="No-bleed margins" value={values.margins}
                options={[{value:"standard",label:"Standard"},{value:"minimal",label:"Minimal"}] as const}
                onChange={value=>set("margins",value)}/>
            </div>
            {values.commentary&&<div className={field}><span>Commentary columns</span>
              <SelectMenu fullWidth label="Commentary columns" value={String(values.commentaryColumns)}
                options={[{value:"1",label:"One"},{value:"2",label:"Two"}]} onChange={value=>set("commentaryColumns",Number(value) as 1|2)}/>
            </div>}
            {(values.translation||values.commentary||values.front||values.back)&&<div className={field}><span>Footnote columns</span>
              <SelectMenu fullWidth label="Footnote columns" value={String(values.footnoteColumns)}
                options={[{value:"1",label:"One"},{value:"2",label:"Two"}]} onChange={value=>set("footnoteColumns",Number(value) as 1|2)}/>
            </div>}
          </div>
          <ParagraphStyles styles={values.paragraphStyles} onChange={next=>set("paragraphStyles",next)}/>
        </ExportSection>
        <ExportSection label="Contents and indexes" icon={ListTree} detail={backMatterCount?`${backMatterCount} on`:undefined} open={active==="contents"} onToggle={show("contents")}>
          <div className={fields}>
            {([["contentsPage","Contents page"],["referenceIndex","Scripture index"]] as const).map(([key,label])=>
              <label key={key} className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
                <input className="size-5 shrink-0" type="checkbox" checked={values[key]??false} onChange={e=>set(key,e.target.checked||undefined)}/>{label}
              </label>)}
          </div>
          {(tools||values.bibliography)&&<div className={field}><span>Bibliography</span>
            <SelectMenu fullWidth label="Bibliography" value={values.bibliography??"none"} descriptionId={`${numberingId}-bibliography`}
              options={[{value:"none",label:"None"},...stylesOffered(values.bibliography)]} onChange={value=>set("bibliography",value==="none"?undefined:value)}/>
            <span id={`${numberingId}-bibliography`} className="text-xs font-normal text-fg-secondary">Uses the sources saved in Project tools.</span>
          </div>}
          {values.bibliography&&<div className={field}><span>Sources to list</span>
            <SelectMenu fullWidth label="Sources to list" value={values.citedSourcesOnly?"cited":"all"} descriptionId={values.citedSourcesOnly?`${numberingId}-cited`:undefined}
              options={[{value:"all",label:"All saved sources"},{value:"cited",label:"Only sources cited in this export"}] as const} onChange={value=>set("citedSourcesOnly",value==="cited"||undefined)}/>
            {values.citedSourcesOnly&&<span id={`${numberingId}-cited`} className="text-xs font-normal text-fg-secondary">Finds citations added with Cite a source. If you change a source’s author, year or title, cite it again.</span>}
          </div>}
          {([["subjectTerms","Subject index","Sabbath; Shabbat; שבת"],["authorTerms","Author index","Buber, Martin; Buber"]] as const).map(([key,label,example])=>
            <label key={key} className={field}>{label}
              <textarea className={inputClass} dir="auto" rows={4} maxLength={8000} value={values[key]??""} aria-describedby={`${numberingId}-${key}`} onChange={e=>set(key,e.target.value||undefined)}/>
              <span id={`${numberingId}-${key}`} className="text-xs font-normal text-fg-secondary">One entry per line. Add other spellings after semicolons, such as <bdi>{example}</bdi>.{key==="subjectTerms"&&" Start a line with a hyphen to put it under the entry above. It lists only places that mention both."}</span>
            </label>)}
        </ExportSection>
        <ExportSection label="Title and copyright" icon={FileText} open={active==="pages"} onToggle={show("pages")}>
          <div className={fields}>
            {(Object.keys(keys) as (keyof typeof keys)[]).filter(key=>key!=="rights").map(key=><label className={field} key={key}>{keys[key]}
              <input className={inputClass} value={values.fields[key]} maxLength={250} onChange={e=>set("fields",{...values.fields,[key]:e.target.value})}/>
            </label>)}
          </div>
          <label className={field}>{keys.rights}
            <textarea className={inputClass} rows={3} value={values.fields.rights} maxLength={2000} onChange={e=>set("fields",{...values.fields,rights:e.target.value})}/>
          </label>
          {allowance?<p className="text-sm text-fg-secondary">Free PDFs say “Created with DrashX” on the copyright or title page.</p>:<><label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input className="size-5 shrink-0" type="checkbox" checked={!!values.drashxColophon} onChange={e=>set("drashxColophon",e.target.checked||undefined)} aria-describedby="drashx-colophon-help"/>
            Add a “Typeset with DrashX” link
          </label>
          <p id="drashx-colophon-help" className="text-xs text-fg-secondary">Optional website credit on an existing PDF title or copyright page. Does not change source credits or editable exports.</p></>}
        </ExportSection>
        <ExportSection label="Credits" icon={UsersRound} detail={credits.length?`${credits.length} added`:undefined} open={active==="credits"} onToggle={show("credits")}>
          <ExportCreditsFields credits={credits} onChange={rows=>set("credits",rows)} catalog={creditCatalog} canManage={canManageCredits}
            onRemove={index=>{setValues(before=>removeContributorCredit(before,index));setMessage("");}}
            restore={creditCatalog?.enabled&&canManageCredits&&!!values.creditExclusions?.length?()=>{setValues(before=>restoreContributorCredits({...before,creditExclusions:[]},creditCatalog));setMessage("");}:undefined}/>
        </ExportSection>
        {tools?.editions&&<ExportSection label="Editions" icon={LibraryBig} detail={editionCount?`${editionCount} recorded`:undefined} open={active==="editions"} onToggle={show("editions")}>
          <EditionRecords project={tools.project} initial={tools.editions} canRecord={tools.canRecord} values={values} onCount={setEditionCount}/>
        </ExportSection>}
      </fieldset>
      {!validContent && <StatusLine>Turn on at least one content option.</StatusLine>}
      {!validRange && <StatusLine>{values.range==="project"?"Choose the books you want to export.":!book?"Choose a book to export.":"Enter a valid first and last chapter and verse."}</StatusLine>}
      {!validCredits && <StatusLine>Complete or remove unfinished credits before building your PDF.</StatusLine>}
      {creditCatalog?.unavailable&&<StatusNotice tone="error" retry>Contributor credits could not be checked. Try again before exporting.</StatusNotice>}
      {pendingCredit&&<StatusLine>Ask contributors to approve their Credit in Profile, or remove the pending credit before building.</StatusLine>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={!validContent||!validRange||!printCreditsReady} aria-disabled={!!pending || undefined} aria-busy={pending==="preview"||undefined} onClick={()=>{if(!pending)void request("preview");}}><ButtonProgress pending={pending==="preview"}><Eye size={16} aria-hidden/>Build preview</ButtonProgress></button>
        {canEdit && <button type="button" className={button} disabled={!!pending||!validContent||!validRange||!validCredits||creditCatalog?.unavailable} aria-busy={pending==="save"||undefined} onClick={()=>void request("save")}><ButtonProgress pending={pending==="save"}><Check size={16} aria-hidden/>Save defaults</ButtonProgress></button>}
      </div>
      <div role="group" aria-label="Other formats" className="flex flex-wrap items-center gap-2">
        {(Object.keys(fileFormats) as FileFormat[]).map(format=><button key={format} type="button" className={button} disabled={!validContent||!validRange||printsCredits(format)&&!printCreditsReady} aria-disabled={!!pending||undefined} aria-busy={pending===format} onClick={()=>void download(format)}><ButtonProgress pending={pending===format}><Download size={16} aria-hidden/>Download {fileFormats[format]}</ButtonProgress></button>)}
      </div>
      <p role="status" aria-live="polite" aria-atomic="true" className="empty:sr-only text-sm text-fg-secondary">
        {pending === "preview" ? "Building a print preview." : previewReady ? `PDF preview ready. ${preview.count} ${preview.count === 1 ? "page" : "pages"}.` : ""}
      </p>
      {previewReady && <button type="button" className={`${button} w-fit`} onClick={goToPreview}><ArrowDown size={16} aria-hidden/>Go to PDF preview</button>}
      {message && <StatusNotice tone="error">{message}</StatusNotice>}
      {problem && <ExportNotice tone="error" notice={problem}>{missingResearch && <button type="button" className={`${button} mt-2`} onClick={removeMissingResearch}>Remove unavailable selections</button>}</ExportNotice>}
      {report?.settings===JSON.stringify(outputSettings) && <div role="group" aria-label={`Check in the ${fileFormats[report.format]} file`} className="grid gap-2">
        {report.warnings.map(notice=><ExportNotice key={notice.text} tone="warning" notice={notice}/>)}
      </div>}
    </section>
    <section aria-labelledby="export-preview" className="min-w-0 self-start rounded-2xl border border-border-subtle bg-surface p-4 xl:sticky xl:top-[calc(var(--site-header-height,5rem)+1rem)]" aria-busy={pending==="preview"}>
      <h2 ref={previewHeading} id="export-preview" tabIndex={-1} className="mb-4 scroll-mt-[calc(var(--site-header-height,5rem)+1rem)] text-xl font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring">PDF preview</h2>
      {pending === "preview" ? <Skeleton className="h-24 w-full md:h-80"/> :
        !current ? <p className="text-fg-secondary">{preview ? "Settings changed. Build a new preview to update the page count." : "Build the preview to check the page count and download the PDF."}</p> :
        <div className="grid gap-3">
          <p>{preview.count} {preview.count === 1 ? "page" : "pages"}</p>
          {preview.warning && <StatusNotice tone="warning">{preview.warning}</StatusNotice>}
          {preview.warnings.map(notice=><ExportNotice key={notice.text} tone="warning" notice={notice}/>)}
          {preview.notices.map(notice=><p key={notice} className="text-fg-secondary">{notice}</p>)}
          <ExportOutline endpoint={endpoint} settings={preview.settings}/>
          {preview.url && <>
            <div className="flex flex-wrap gap-2">
              {allowance?<button type="button" className={button} aria-disabled={!!pending||undefined} aria-busy={pending==="pdf"||undefined} onClick={()=>{if(!pending)void downloadPdf();}}><ButtonProgress pending={pending==="pdf"}><Download size={16} aria-hidden/>Download PDF</ButtonProgress></button>:<a className={`${button} w-fit`} href={preview.url} download={preview.filename ?? (preview.warning ? "drashx-print.pdf" : "drashx-kdp-hardcover.pdf")}><Download size={16} aria-hidden/>{preview.warning ? "Download standard PDF" : "Download KDP hardcover PDF"}</a>}
              {/* Phones have no inline preview: the same finished file opens in the browser's own viewer. */}
              <a className={`${button} w-fit md:hidden`} href={preview.url} target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden/>{allowance?"Open preview":"Open PDF"}</a>
            </div>
            {allowance&&<p role="status" className="text-sm text-fg-secondary">{pdfAllowanceText(allowance)} Previews, Word, EPUB and downloading the same unchanged book again are not counted. <Link href="/pricing" prefetch={false} className="text-md-primary underline">Compare Free and Pro</Link></p>}
            <iframe src={preview.url} className="hidden h-[62vh] w-full rounded-xl border border-border-control md:block" title={preview.warning ? "Standard PDF preview" : "KDP hardcover print preview"}/>
          </>}
        </div>}
    </section>
  </div>;
}
