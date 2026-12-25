import "server-only";
import { Skeleton } from "@/app/components/skeleton";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { findCatalogBook, publicOpeningVerse, publicReferenceVerse } from "@/lib/scripture";
import { scriptureHtmlLang, scriptureScriptClass } from "@/lib/scripture-display";

/**
 * Render only bundled, public Scripture while the authoritative account and
 * project data streams in. Never represent this as a saved project edition,
 * include private metadata or enable editing against these preview rows.
 */
export function NativeChapterPreview({ book, chapter, project=false, anchor }:{
  book:string;chapter:string;project?:boolean;anchor?:number|null;
}) {
  const catalog=findCatalogBook(book),number=Number(chapter);
  if(!catalog||!Number.isInteger(number)||!catalog.chapters.includes(number))return <ReaderSkeleton project={project}/>;
  let opening;
  try{opening=publicOpeningVerse(catalog,number);}catch{return <ReaderSkeleton project={project}/>;}
  if(!opening)return <ReaderSkeleton project={project}/>;
  const start=Number.isInteger(anchor)&&anchor!=null&&anchor>=0&&publicReferenceVerse(catalog,number,anchor)?anchor:opening.number;
  const rows=[];
  for(let verse=start;verse<start+6;verse++){const item=publicReferenceVerse(catalog,number,verse);if(item)rows.push(item);}
  if(!rows.length)return <ReaderSkeleton project={project}/>;
  const lang=scriptureHtmlLang(catalog.languageCode);
  const showTranslation=lang!=="en";
  return <div data-native-reader-preview data-reader-workspace aria-busy="true" className={project?"mx-auto grid w-full min-w-0 grid-cols-1 items-start md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] md:gap-3 lg:gap-5":"w-full"}>
    <section aria-label="Built-in Scripture preview" className={`mx-auto flex w-full min-w-0 flex-col px-4 pb-16 pt-4 md:px-6 ${project?"":"md:max-w-[720px]"}`}>
      <header className="mb-2 flex min-h-14 items-center justify-between gap-2 border-b border-border-subtle">
        <h1 className="min-w-0 text-lg font-semibold">{catalog.title} {number}</h1>
      </header>
      <div role="status" className="mb-1 text-xs font-medium text-fg-secondary">
        {project?"Built-in reference · Loading project edits…":"Built-in reference · Loading reading options…"}
      </div>
      {rows.map(row=><article key={row.osisId} aria-label={`${catalog.title} ${number}:${row.number}, reference preview`} className="relative py-4">
        <span className="absolute start-1 top-5 font-mono text-xs text-fg-secondary">{row.number}</span>
        <div className="flex min-w-0 flex-col gap-3 ps-14">
          {row.original&&<p lang={lang} dir={catalog.direction} className={`${scriptureScriptClass(catalog.languageCode,catalog.direction)} break-words text-xl leading-relaxed`}>{row.original}</p>}
          {showTranslation&&row.translation&&!row.omittedInBase&&<p lang="en" dir="ltr" className="break-words text-base leading-relaxed text-fg-secondary">{row.translation}</p>}
        </div>
      </article>)}
    </section>
    {project&&<aside data-project-commentary-placeholder aria-hidden="true" className="hidden min-w-0 self-start rounded-3xl bg-md-surface-container p-4 md:me-4 md:grid md:gap-3 lg:p-5"><Skeleton className="mb-2 h-4 w-28"/><Skeleton className="h-4 w-3/4"/></aside>}
  </div>;
}
