import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { pageTitleClass } from "@/app/components/page-header";
import {RememberProject} from "@/app/components/remember-project";
import {projectResumeCookie} from "@/lib/project-resume";
import {SectionDisplayRegistration} from "@/app/components/section-display-registration";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentReaderProjects} from "@/lib/reader-projects";
import {ChevronRight} from "lucide-react";
import {currentUser} from "@/lib/supabase/server";
import {parseSectionPage,readSection,sectionReaderHref,sectionTranslationAvailable} from "@/lib/section-reader";
import {canonicalLanguageTag,languageDirection,languageName,sectionTextRole} from "@/lib/language-availability";
import {decodeSectionTranslation,sectionProjectHref} from "@/lib/project-section-translation";
import {LanguageAvailabilityBadge,LanguageAvailabilityDetails} from "@/app/components/language-availability";
import {PageBackLink,pageBackTitleRowClass} from "@/app/components/page-back-link";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import {SectionExportButton} from "@/app/components/section-export-button";
import {Skeleton} from "@/app/components/skeleton";
import {SectionTranslationEditor} from "./translation-editor";
export const metadata={title:"Original-language translation · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{slug:string;work:string;segments?:string[]}>;searchParams:Promise<{page?:string|string[]}>};
async function Content({params,searchParams}:Props){
 const {slug,work,segments=[]}=await params;
 const {user,supabase}=await currentUser();
 if(!user||!supabase)redirect("/login?next="+encodeURIComponent(sectionProjectHref(slug,work,segments)));
 const found=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();
 if(found.error||!found.data)notFound();
 const member=await supabase.from("project_members").select("project_id").eq("project_id",found.data.id).eq("user_id",user.id).maybeSingle();
 if(member.error||!member.data)notFound();
 const page=parseSectionPage((await searchParams).page);if(!page)notFound();
 const result=await readSection(work,segments,page);
 if(result.kind!=="ok")notFound();
 if(result.texts.length||result.childTexts)await countFeatureUse("editor");
 const data=result.node?await supabase.rpc("my_project_section_translation",{p_project:found.data.id,p_section:result.node.id}):null;
 const state=data&&!data.error?decodeSectionTranslation(data.data):null;
 const sourceAvailable=result.node?await sectionTranslationAvailable(result.node.id):false;
 const sectionRoot=sectionProjectHref(slug,work);
 const hasProjectSource=(await currentReaderProjects()).some(p=>p.slug===slug&&p.sectionStartHref?.startsWith(sectionRoot+"/"));
 const availability=result.node&&result.texts.length?result.passageAvailability:result.workAvailability;
 const hasOriginal=result.texts.some(text=>text.body.trim()&&sectionTextRole(result.work.language_code,text.language_code)==="original");
 const hasSourceText=result.texts.some(text=>text.body.trim());
 const canExport=result.node?hasOriginal&&(sourceAvailable||!!state?.items.length||hasProjectSource):hasProjectSource&&!!result.workAvailability?.readableUnits;
 return <main className={pageFrame()}><header><div className={pageBackTitleRowClass}><PageBackLink guarded href={segments.length?sectionProjectHref(slug,work,segments.slice(0,-1)):`/projects/${slug}`} label="Back"/><h1 className={pageTitleClass}>{result.node?.title??result.work.title}</h1><LanguageAvailabilityBadge availability={availability}/></div><p className="text-sm text-fg-secondary">{found.data.title} · {result.work.title}</p><LanguageAvailabilityDetails availability={availability}/></header>
 <RememberProject cookie={projectResumeCookie(user.id)} project={slug} section={[work,...segments].join("/")}/>
 <SectionDisplayRegistration path={sectionProjectHref(slug,work,segments)} hasOriginal={hasOriginal} hasTranslation={!!state?.items.length||result.texts.some(text=>text.body.trim()&&sectionTextRole(result.work.language_code,text.language_code)==="translation")}/>
 {result.texts.map(text=>{const lang=canonicalLanguageTag(text.language_code)??"und";return <section key={lang} lang={lang} dir={languageDirection(lang,text.direction)} className="min-w-0"><h2 className="text-sm font-medium text-fg-secondary">{languageName(lang)} · Source</h2><p data-section-text-role={sectionTextRole(result.work.language_code,lang)} className={"scripture-section whitespace-pre-wrap wrap-anywhere "+(["ar","fa","ur"].includes(lang.split("-")[0])?"scripture-ar":["he","hbo"].includes(lang.split("-")[0])?"scripture-he":lang.startsWith("grc")?"scripture-grc":"scripture-en")}>{text.body}</p></section>;})}
 {result.node&&state&&(state.editable||state.items.length>0||sourceAvailable)&&<SectionTranslationEditor key={`${user.id}:${found.data.id}:${result.node.id}`} accountId={user.id} projectId={found.data.id} project={slug} section={result.node.id} original={result.work.language_code} state={state}/>}
 {result.node&&hasSourceText&&state&&!state.editable&&!state.items.length&&!sourceAvailable&&<p className="text-sm text-fg-secondary">Translation writing is unavailable for this source.</p>}
 {result.node&&!hasSourceText&&!result.children.length&&!state?.items.length&&<p className="text-sm text-fg-secondary">No source text has been added to this section yet.</p>}
 {result.children.length>0&&<ul className="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">{result.children.map(child=><li key={child.id}><GuardedWorkspaceLink href={sectionProjectHref(slug,work,[...segments,child.slug])} className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl px-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="min-w-0 wrap-anywhere">{child.title}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></GuardedWorkspaceLink></li>)}</ul>}
 {(page>1||result.hasNext)&&<nav aria-label="Section list pages" className="flex flex-wrap gap-4">{page>1&&<GuardedWorkspaceLink className="inline-flex min-h-11 items-center text-md-primary underline" href={sectionProjectHref(slug,work,segments)+(page>2?"?page="+(page-1):"")}>Previous sections</GuardedWorkspaceLink>}{result.hasNext&&<GuardedWorkspaceLink className="inline-flex min-h-11 items-center text-md-primary underline" href={sectionProjectHref(slug,work,segments)+"?page="+(page+1)}>Next sections</GuardedWorkspaceLink>}</nav>}
 {canExport&&["public-domain","cc-by-4.0"].includes(result.work.license)&&<SectionExportButton href={`/projects/${slug}/sections/export?work=${result.work.id}${result.node?`&section=${result.node.id}`:""}`} label={`Export ${result.node?"section":"work"} (PDF)`}/>}
 <GuardedWorkspaceLink href={sectionReaderHref(work,segments)} className="text-sm text-md-primary underline">Read the public source</GuardedWorkspaceLink>
 <p className="text-xs text-fg-secondary">{result.work.attribution} · {result.work.license}</p>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><Content {...props}/></Suspense>;}
