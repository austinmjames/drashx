import Link from "next/link";
import { publicWorkPath } from "@/lib/public-work-publication";
import type { ContributionTotals,PublishedPortfolio } from "@/lib/profile-portfolio";
function Totals({values}:{values:{label:string;value:number|null}[]}){
 const visible=values.filter(item=>item.value!==null);
 return visible.length?<dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{visible.map(item=><div key={item.label} className="min-w-0"><dt className="text-xs text-fg-secondary">{item.label}</dt><dd className="text-lg font-semibold tabular-nums">{item.value}</dd></div>)}</dl>:null;
}
/** The owner's own totals, for Edit profile only. Never put these on a public page. */
export function PrivateContributionTotals({value}:{value:ContributionTotals}){
 return <Totals values={[{label:"Commentary",value:value.commentary},{label:"Articles",value:value.articles},{label:"Translated verses",value:value.translatedVerses},{label:"Replies",value:value.replies}]}/>;
}
/** What the author chose to show, counted from approved public copies. `preview` sits under the Preview heading. */
export function PublicPortfolio({value,preview=false}:{value:PublishedPortfolio;preview?:boolean}){
 const Heading=preview?"h3":"h2",contributions=[{label:"Published commentary",value:value.commentary},{label:"Published articles",value:value.articles}];
 const card="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4",title="text-sm font-semibold";
 const hasContributions=contributions.some(item=>item.value!==null);
 if(!value.works.length&&!hasContributions&&value.projects===null)return null;
 return <>
 {hasContributions&&<section aria-label="Contributions" className={card}><Heading className={title}>Contributions</Heading><Totals values={contributions}/></section>}
 {value.projects!==null&&<section aria-label="Projects" className={card}><Heading className={title}>Projects</Heading><Totals values={[{label:"With published work",value:value.projects}]}/></section>}
 {value.works.length>0&&<section aria-label="Published works" className={card}><Heading className={title}>Published works</Heading><ul className="grid gap-1">{value.works.map(work=><li key={work.id}><Link className="block rounded-xl p-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" href={publicWorkPath(work.id)}><span dir="auto" className="block font-medium wrap-anywhere">{work.title}</span><span className="text-sm text-fg-secondary">{work.kind==="commentary"?"Commentary author":"Article author"} · {work.reference}{work.byline?" · "+work.byline:""}</span></Link></li>)}</ul></section>}
 </>;
}
