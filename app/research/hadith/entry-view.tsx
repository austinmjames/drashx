import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { pageFrame } from "@/app/components/page-frame";
import {Suspense} from "react";
import {connection} from "next/server";
import Link from "next/link";
import {readHadith} from "@/lib/hadeethenc";
import {hadeethEncTitle,hadeethEncEditions} from "@/lib/hadeethenc-catalog";
import {InformationPageHeading} from "@/app/components/information-page-heading";
import Loading from "./loading";
function Field({label,value,lang}:{label:string;value:string|undefined;lang:"ar"|"en"}){
 if(!value)return null;
 return <section className="grid min-w-0 gap-1"><h3 className="text-xs font-medium text-fg-secondary">{label}</h3><p lang={lang} dir={lang==="ar"?"rtl":"ltr"} className={`whitespace-pre-wrap wrap-anywhere ${lang==="ar"?"scripture-ar text-xl":"leading-7"}`}>{value}</p></section>
}
type Props={params:Promise<{id:string}>};
async function Content({params}:Props){
 await connection();const {id}=await params,record=readHadith(id),source=hadeethEncEditions();
 if(!record||!source)return <main className={pageFrame()}><InformationPageHeading title={hadeethEncTitle} back={{href:"/research/hadith",label:"Back to hadiths"}}/><p role="status">This reference is unavailable.</p></main>;
 const ar=record.ar!.csv,en=record.en?.csv;
 return <main className={pageFrame("split")}><InformationPageHeading title={hadeethEncTitle} back={{href:"/research/hadith",label:"Back to hadiths"}}><p className="text-sm text-fg-secondary">HadeethEnc.com · Source ID {id} · Free read-only reference</p></InformationPageHeading>
 <h2 className="text-xl font-semibold wrap-anywhere" dir={en?"ltr":"rtl"} lang={en?"en":"ar"}>{en?.title??ar.title}</h2>
 {record.unpaired&&<p role="note" className="rounded-xl bg-md-surface-container p-3 text-sm">The publisher’s Arabic and English exports for this entry contain different Arabic wording or versions. They are displayed separately; the English translation is not presented as an exact translation of the current Arabic text.</p>}
 <div className="grid min-w-0 gap-4 lg:grid-cols-2"><article className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">Arabic · v{source.ar.version}</h2><Field label="Title" value={ar.title} lang="ar"/><Field label="Hadith" value={ar.hadith_text} lang="ar"/><Field label="Explanation" value={ar.explanation} lang="ar"/><Field label="Word meanings" value={ar.word_meanings} lang="ar"/><Field label="Benefits" value={ar.benefits} lang="ar"/><Field label="Grade (publisher)" value={ar.grade} lang="ar"/><Field label="Attribution" value={ar.takhrij} lang="ar"/><Field label="References (publisher database)" value={typeof record.ar?.sqlite.reference==="string"?record.ar.sqlite.reference:undefined} lang="ar"/><a className="inline-flex min-h-11 items-center underline text-md-primary" href={ar.link} rel="noreferrer">Arabic source · HadeethEnc.com</a></article>
 {en?<article className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4"><h2 className="font-semibold">English · v{source.en.version}</h2><Field label="Title" value={en.title} lang="en"/><Field label="Hadith" value={en.hadith_text} lang="en"/><Field label="Explanation" value={en.explanation} lang="en"/><Field label="Benefits" value={en.benefits} lang="en"/><Field label="Grade (publisher)" value={en.grade} lang="en"/><Field label="Attribution" value={en.takhrij} lang="en"/><details className="rounded-xl bg-md-surface-high p-3" open={record.unpaired||undefined}><DisclosureSummary>Arabic companion in English source edition</DisclosureSummary><div className="grid gap-4 pt-2"><Field label="Title" value={en.title_ar} lang="ar"/><Field label="Hadith" value={en.hadith_text_ar} lang="ar"/><Field label="Explanation" value={en.explanation_ar} lang="ar"/><Field label="Benefits" value={en.benefits_ar} lang="ar"/><Field label="Grade" value={en.grade_ar} lang="ar"/><Field label="Attribution" value={en.takhrij_ar} lang="ar"/></div></details><a className="inline-flex min-h-11 items-center underline text-md-primary" href={en.link} rel="noreferrer">English source · HadeethEnc.com</a></article>:<p className="text-sm text-fg-secondary">No English translation in the current publisher edition.</p>}</div>
 {record.categories.length>0&&<section className="grid gap-2"><h2 className="font-semibold">Source categories</h2><ul className="flex flex-wrap gap-2">{record.categories.map(c=><li key={c.id}><Link href={`/research/hadith?category=${c.id}`} className="inline-flex min-h-11 items-center rounded-full bg-md-surface-container px-3 text-sm wrap-anywhere">{c.english??<span lang="ar" dir="rtl">{c.title}</span>}</Link></li>)}</ul></section>}
 <section className="grid gap-1 text-xs text-fg-secondary"><h2 className="font-medium">Publisher notices</h2><p className="whitespace-pre-wrap wrap-anywhere">{source.ar.csv.notice[0]}</p>{en&&<p className="whitespace-pre-wrap wrap-anywhere">{source.en.csv.notice[0]}</p>}<a className="underline min-h-11 inline-flex items-center w-fit" href="https://hadeethenc.com/en/api-docs" rel="noreferrer">Source permission and conditions</a></section></main>;
}
export default function Page(props:Props){return <Suspense fallback={<Loading/>}><Content {...props}/></Suspense>}
