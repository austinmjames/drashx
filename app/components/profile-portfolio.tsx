import Link from "next/link";
import { publicWorkPath } from "@/lib/public-work-publication";
import type { ContributionTotals,PublishedPortfolio } from "@/lib/profile-portfolio";
function Totals({values}:{values:{label:string;value:number|null}[]}){
 const visible=values.filter(item=>item.value!==null);
 return visible.length?<dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{visible.map(item=><div key={item.label} className="min-w-0"><dt className="text-xs text-fg-secondary">{item.label}</dt><dd className="text-lg font-semibold tabular-nums">{item.value}</dd></div>)}</dl>:null;
}
export function PrivateContributionTotals({value}:{value:ContributionTotals}){
 return <section className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">My contributions</h2><p className="text-xs text-fg-secondary">Only you can see these totals. Translation count uses distinct verses whose latest saved edit is attributed to you.</p><Totals values={[{label:"Active projects",value:value.projects},{label:"Commentary",value:value.commentary},{label:"Articles",value:value.articles},{label:"Translated verses",value:value.translatedVerses},{label:"Replies",value:value.replies}]}/></section>;
}
export function PublicPortfolio({value}:{value:PublishedPortfolio}){
 const stats=[{label:"Projects with published work",value:value.projects},{label:"Published commentary",value:value.commentary},{label:"Published articles",value:value.articles}];
 if(!value.works.length&&!stats.some(item=>item.value!==null))return null;
 return <section className="mt-3 grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4" aria-label="Public author portfolio"><Totals values={stats}/>
 {value.works.length>0&&<div className="grid gap-2"><h2 className="text-lg font-semibold">Published works</h2><ul className="grid gap-1">{value.works.map(work=><li key={work.id}><Link className="block rounded-xl p-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" href={publicWorkPath(work.id)}><span dir="auto" className="block font-medium wrap-anywhere">{work.title}</span><span className="text-sm text-fg-secondary">{work.kind==="commentary"?"Commentary author":"Article author"} · {work.reference}{work.byline?" · "+work.byline:""}</span></Link></li>)}</ul></div>}
 </section>;
}
