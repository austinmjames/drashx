"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, Save } from "lucide-react";
import { Skeleton } from "@/app/components/skeleton";
import { KDP_HARDCOVER_TRIMS } from "@/lib/print";
import { EXPORT_FIELDS, type ExportBook, type ExportOptions } from "@/lib/project-export-options";

const input = "min-h-11 w-full rounded-xl border border-border-control bg-surface px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-control px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-55";
const keys = { title:"Title",subtitle:"Subtitle",author:"Author(s)",translator:"Translator",edition:"Edition",publisher:"Publisher",year:"Year",copyrightHolder:"Copyright holder",isbn:"ISBN",rights:"Rights and acknowledgments" };
type Preview = { url?: string; count: number; warning?: string; notices: string[]; settings: string };

export function ExportStudio({options, books, canEdit, endpoint}: {options: ExportOptions; books: ExportBook[]; canEdit: boolean; endpoint: string}) {
  const [values,setValues] = useState(options);
  const [preview,setPreview] = useState<Preview>();
  const [pending,setPending] = useState<"save"|"preview">();
  const [message,setMessage] = useState("");
  const urlRef = useRef<string|undefined>(undefined);
  const requestRef = useRef<AbortController|undefined>(undefined);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); requestRef.current?.abort(); },[]);
  const book = books.find(b => b.id === values.book) ?? books[0];
  const validContent = values.original || values.translation || values.commentary;
  const validRange = values.range !== "chapters" || (values.start >= 1 && values.end >= values.start && values.end <= book.chapterCount);
  const current = preview?.settings === JSON.stringify(values);
  const set = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setValues(before => ({...before,[key]:value}));
    setMessage("");
  };
  const flags = [
    ["original","Original language"], ["translation","English translation and footnotes"], ["commentary","Commentary and footnotes"],
    ["annotatedOnly","Only verses with commentary"], ["sidenotes","Include sidenotes"], ["front","Include saved front matter"],
    ["back","Include saved back matter"], ["appendix","Include appendix articles"],
  ] as const;
  async function request(intent: "save"|"preview") {
    if (!validContent || !validRange || pending) return;
    setPending(intent); setMessage("");
    const settings = JSON.stringify(values);
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({intent,options:values}),signal:controller.signal});
      if (response.headers.get("content-type")?.startsWith("application/pdf")) {
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(await response.blob());
        setPreview({url:urlRef.current,count:Number(response.headers.get("X-DrashX-Pages")),notices:JSON.parse(decodeURIComponent(response.headers.get("X-DrashX-Export-Notices") ?? "[]")),settings});
        return;
      }
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "The request failed."); return; }
      if (intent === "save") { setMessage("Project defaults saved."); return; }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = undefined;
      setPreview({count:result.pageCount,warning:result.warning,notices:result.notices ?? [],settings});
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setMessage("The request did not finish. Try again.");
    } finally {
      setPending(undefined);
    }
  }
  return <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section aria-labelledby="export-settings" className="flex min-w-0 flex-col gap-5">
      <h2 id="export-settings" className="text-xl font-semibold">Book setup</h2>
      <fieldset disabled={!!pending} className="grid gap-4">
        <label className="grid gap-1">Hardcover trim
          <select className={input} value={values.trim} onChange={e=>set("trim",Number(e.target.value))}>
            {KDP_HARDCOVER_TRIMS.map((trim,i)=><option key={i} value={i}>{trim.widthIn} × {trim.heightIn} in</option>)}
          </select>
        </label>
        <label className="grid gap-1">No-bleed margins
          <select className={input} value={values.margins} onChange={e=>set("margins",e.target.value as ExportOptions["margins"])}>
            <option value="standard">Standard</option><option value="minimal">Minimal</option>
          </select>
        </label>
        <label className="grid gap-1">Range
          <select className={input} value={values.range} onChange={e=>set("range",e.target.value as ExportOptions["range"])}>
            <option value="project">Whole project</option><option value="book">One book</option><option value="chapters">Chapter range</option>
          </select>
        </label>
        {values.range !== "project" && <label className="grid gap-1">Book
          <select className={input} value={book.id} onChange={e=>{ const id=Number(e.target.value); setValues(v=>({...v,book:id,start:1,end:1}));setMessage(""); }}>
            {books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
        </label>}
        {values.range === "chapters" && <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1">First chapter<input className={input} type="number" min="1" max={book.chapterCount} value={values.start || ""} onChange={e=>set("start",Number(e.target.value))}/></label>
          <label className="grid gap-1">Last chapter<input className={input} type="number" min="1" max={book.chapterCount} value={values.end || ""} onChange={e=>set("end",Number(e.target.value))}/></label>
        </div>}
        <div>
          <p className="font-medium">Content and book pages</p>
          {flags.map(([key,label])=><label key={key} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={values[key]} disabled={key === "sidenotes" && !values.commentary} onChange={e=>set(key,e.target.checked)}/>{label}
          </label>)}
        </div>
        <div>
          <p className="font-medium">Layout: Stacked</p>
          <p className="text-sm text-fg-secondary">Facing pages are not available in this release.</p>
        </div>
        {([["verseColumns","Verse columns"],["commentaryColumns","Commentary columns"],["footnoteColumns","Footnote columns"]] as const).map(([key,label]) =>
          <label key={key} className="grid gap-1">{label}
            <select className={input} value={key === "verseColumns" && (!values.original || !values.translation) ? 1 : values[key]}
              disabled={key === "verseColumns" && (!values.original || !values.translation)} onChange={e=>set(key,Number(e.target.value) as 1|2)}>
              <option value={1}>One</option><option value={2}>Two</option>
            </select>
            {key === "verseColumns" && (!values.original || !values.translation) && <small>Two columns need the original and translation.</small>}
          </label>)}
        <details>
          <summary className="min-h-11 cursor-pointer font-medium">Title and copyright pages</summary>
          <div className="grid gap-3">{EXPORT_FIELDS.map(key=><label className="grid gap-1" key={key}>{keys[key]}
            <input className={input} value={values.fields[key]} maxLength={key === "rights" ? 2000 : 250} onChange={e=>set("fields",{...values.fields,[key]:e.target.value})}/>
          </label>)}</div>
        </details>
      </fieldset>
      {!validContent && <p role="status">Turn on at least one content option.</p>}
      {!validRange && <p role="status">Enter a valid first and last chapter.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!!pending || !validContent || !validRange} onClick={()=>void request("preview")}><Eye size={16} aria-hidden/>Build preview</button>
        {canEdit && <button type="button" className={button} disabled={!!pending || !validContent || !validRange} onClick={()=>void request("save")}><Save size={16} aria-hidden/>Save defaults</button>}
      </div>
      <p aria-live="polite">{message}</p>
    </section>
    <section aria-labelledby="export-preview" className="min-w-0" aria-busy={pending==="preview"}>
      <h2 id="export-preview" className="mb-4 text-xl font-semibold">PDF preview</h2>
      {pending === "preview" ? <><p role="status" className="sr-only">Building a print preview.</p><Skeleton className="h-80 w-full"/></> :
        !current ? <p className="text-fg-secondary">{preview ? "Settings changed. Build a new preview to update the page count." : "Build the preview to check the page count and download the PDF."}</p> :
        <div className="grid gap-3">
          <p>{preview.count} {preview.count === 1 ? "page" : "pages"}</p>
          {preview.warning && <p role="status" className="rounded-xl border border-border-control p-3">{preview.warning}</p>}
          {preview.notices.map(notice=><p key={notice} className="text-fg-secondary">{notice}</p>)}
          {preview.url && <>
            <a className={`${button} w-fit`} href={preview.url} download="drashx-kdp-hardcover.pdf"><Download size={16} aria-hidden/>Download PDF</a>
            <iframe src={preview.url} className="h-[65vh] w-full rounded-xl border border-border-control" title="KDP hardcover print preview"/>
          </>}
        </div>}
    </section>
  </div>;
}
