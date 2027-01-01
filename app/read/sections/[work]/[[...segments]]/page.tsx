import {countFeatureUse} from "@/lib/feature-use-server";
import { actionButtonClass } from "@/app/components/action-button";
import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { readSectionMetadata } from "@/lib/section-reader";
import { clipShareText } from "@/lib/public-work-sharing";
import { pageTitleClass } from "@/app/components/page-header";
import {SectionDisplayRegistration} from "@/app/components/section-display-registration";
import { LanguageAvailabilityBadge,LanguageAvailabilityDetails } from "@/app/components/language-availability";
import { canonicalLanguageTag,languageName,languageDirection,sectionTextRole } from "@/lib/language-availability";
import { StatusNotice } from "@/app/components/status-notice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { parseSectionPage, readSection, sectionReaderHref, sectionTranslationAvailable } from "@/lib/section-reader";
import {currentProjectResume} from "@/lib/project-resume";
import {sectionProjectCreationHref,sectionProjectHref} from "@/lib/project-section-translation";
import LoadingSections from "../../loading";
import {QuranAttribution,QuranAyahList,QuranSourceLine} from "@/app/components/quran-section-reader";

type Params = { work: string; segments?: string[] };
type Query = { page?: string | string[] };

const tapLink = "inline-flex min-h-11 min-w-0 items-center py-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export async function generateMetadata({params}:{params:Promise<Params>}):Promise<Metadata>{
 const {work,segments=[]}=await params;
 const info=await readSectionMetadata(work,segments);
 if(!info)return unavailablePublicMetadata("Section unavailable · DrashX");
 const title=clipShareText(info.title,100),workTitle=clipShareText(info.workTitle,100);
 return publicMetadata(title+" · DrashX","Read "+title+(title===workTitle?"":" in "+workTitle)+" in the public section reader.",info.path);
}

export default function WorkSectionPage({params,searchParams}: {params: Promise<Params>; searchParams: Promise<Query>}) {
  return <Suspense fallback={<LoadingSections/>}><WorkSection params={params} searchParams={searchParams}/></Suspense>;
}

async function WorkSection({params,searchParams}: {params: Promise<Params>; searchParams: Promise<Query>}) {
  await connection();
  const {work,segments=[]} = await params;
  const page = parseSectionPage((await searchParams).page);
  if (!page) notFound();
  const result = await readSection(work,segments,page);
  if (result.kind === "missing") notFound();
  if (result.kind !== "ok") return (
    <main className={pageFrame()}>
      <Link className={tapLink} href={sectionReaderHref()}>Section reader</Link>
      <h1 className={pageTitleClass}>Section unavailable</h1>
      <StatusNotice tone={result.kind === "unconfigured" ? "warning" : "error"} retry={result.kind === "unconfigured" ? undefined : true}>{result.kind === "unconfigured" ? "The section catalog is not configured." : "This section could not be loaded."}</StatusNotice>
    </main>
  );
  // A list of sections only leads to a text, so it does not count.
  if(result.texts.length||result.childTexts)await countFeatureUse("reader");
  const isQuran=work==="quran";
  const canTranslate=!isQuran&&result.node&&await sectionTranslationAvailable(result.node.id);
  const active=canTranslate?await currentProjectResume():null;
  const crumbs = [
    {title:"Section reader",href:sectionReaderHref()},
    {title:result.work.title,href:sectionReaderHref(work)},
    ...result.trail.map((step,index)=>({title:step.title,href:sectionReaderHref(work,segments.slice(0,index+1))})),
  ];
  return (
    <main className={pageFrame("reading", "[overflow-wrap:anywhere]")}>
      <nav aria-label="Breadcrumbs" className="text-sm text-fg-secondary">
        <ol className="flex flex-wrap items-center gap-x-2">
          {crumbs.map((crumb,index) => (
            <li className="inline-flex min-w-0 max-w-full items-center gap-2" key={crumb.href}>
              {index > 0 && <ChevronRight aria-hidden="true" size={14} className="shrink-0 rtl:rotate-180" />}
              {index === crumbs.length - 1 ? <span aria-current="page" className="text-fg-primary">{crumb.title}</span> :
                <Link className={tapLink} href={crumb.href}>{crumb.title}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <header>
        {result.node && <p className="text-sm capitalize text-fg-secondary">{result.node.kind.replaceAll("-"," ")}</p>}
        <div className="flex flex-wrap items-center gap-2"><h1 className={pageTitleClass}>{result.node?.title ?? result.work.title}</h1><LanguageAvailabilityBadge availability={result.node&&result.texts.length?result.passageAvailability:result.workAvailability}/></div>
        <LanguageAvailabilityDetails availability={result.node&&result.texts.length?result.passageAvailability:result.workAvailability}/>
        {isQuran&&<QuranSourceLine license={result.work.license}/>}
      </header>
      <SectionDisplayRegistration path={sectionReaderHref(work,segments)} hasOriginal={!!result.childTexts||result.texts.some(text=>text.body.trim()&&sectionTextRole(result.work.language_code,text.language_code)==="original")} hasTranslation={Object.values(result.childTexts??{}).some(ts=>ts.some(t=>t.language_code==="en"))||result.texts.some(text=>text.body.trim()&&sectionTextRole(result.work.language_code,text.language_code)==="translation")}/>
      {result.texts.length ? (
        <article aria-label="Section text" className="grid gap-6">
          {result.texts.map(text => {
            const lang=canonicalLanguageTag(text.language_code)??"und";
            const baseLanguage=lang.split("-")[0];
            const direction=languageDirection(lang,text.direction);
            return <section key={text.language_code} lang={lang} dir={direction} className="min-w-0">
              {result.texts.length>1&&<h2 className="mb-1 text-xs font-medium text-fg-secondary">{languageName(lang)}</h2>}
              <p data-section-text-role={sectionTextRole(result.work.language_code,lang)} className={`scripture-section whitespace-pre-wrap wrap-anywhere ${["he","hbo"].includes(baseLanguage) ? "scripture-he" : baseLanguage === "grc" ? "scripture-grc" : ["ar","fa","ur"].includes(baseLanguage) ? "scripture-ar" : "scripture-en"}`}>{text.body}</p>
            </section>;
          })}
        </article>
      ) : result.node && !result.children.length ? <p>No text has been added to this section yet.</p> : null}
      {canTranslate&&<div className="flex flex-wrap items-center gap-2">{active?.project.canTranslate&&<Link href={sectionProjectHref(active.project.slug,work,segments)} className={actionButtonClass("tonal")}>Translate in {active.project.title}</Link>}<Link href={sectionProjectCreationHref(work,segments)} className={actionButtonClass("tonal")}>Start a translation project</Link></div>}
      {result.children.length > 0 && (
        <section aria-labelledby="nested-sections">
          <h2 id="nested-sections" className="mb-2 text-xl font-semibold">{isQuran?(result.childTexts?"Ayahs":"Surahs"):"Sections"}</h2>
          {result.childTexts?<QuranAyahList childrenRows={result.children} texts={result.childTexts} work={work} segments={segments}/>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-2">
            {result.children.map(child => (
              <li key={child.id}>
                <Link className={`${tapLink} flex w-full justify-between gap-3`} href={sectionReaderHref(work,[...segments,child.slug])}>
                  <span>{child.title}</span><ChevronRight size={16} className="shrink-0 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>}
          {(page > 1 || result.hasNext) && <nav aria-label="Section list pages" className="mt-3 flex flex-wrap gap-4">
            {page > 1 && <Link className={tapLink} rel="prev" href={sectionReaderHref(work,segments,page-1)}>Previous sections</Link>}
            {result.hasNext && <Link className={tapLink} rel="next" href={sectionReaderHref(work,segments,page+1)}>Next sections</Link>}
          </nav>}
        </section>
      )}
      {isQuran?<QuranAttribution notice={result.work.attribution} license={result.work.license}/>:result.texts.length > 0 && <footer className="text-sm text-fg-secondary">
        {result.work.attribution} {result.work.license}
      </footer>}
    </main>
  );
}
