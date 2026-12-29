import Link from "next/link";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {encyclopediaHref} from "@/lib/encyclopedia";
import {perspectives,type EncyclopediaEntry,type SourceLocator} from "@/lib/encyclopedia-data";
import {findCatalogBook} from "@/lib/scripture";

function Source({source}:{source:SourceLocator}){
 if(source.osis){
  const [code,chapter,verse]=source.osis.split("."),book=findCatalogBook(code);
  if(book)return <Link prefetch={false} href={`/read/${book.slug}/${chapter}?v=${verse}&resume=0`} className="inline-flex min-h-11 items-center text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring">{source.label}</Link>;
 }
 return source.url?<a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring">{source.label}</a>:<span>{source.label}</span>;
}
export function EntryClaims({entry}:{entry:EncyclopediaEntry}){
 const groups=Object.entries(perspectives).flatMap(([key,label])=>{
  const claims=entry.claims.filter(claim=>claim.perspective===key);
  return claims.length?[{key,label,claims}]:[];
 });
 return <section aria-label="Sourced encyclopedia entry" className="grid min-w-0 gap-3">
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="font-medium">Sourced overview</h2><span className="text-xs text-fg-secondary">{entry.era}</span></div>
  <p className="text-sm text-fg-secondary">Original DrashX summaries. Scriptural accounts and later traditions are not automatically historical evidence. This entry reflects the cited sources, not every view.</p>
  <div className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-3 sm:px-4">
   {groups.map(group=><details key={group.key} open={group===groups[0]} className="py-1"><DisclosureSummary>{group.label}</DisclosureSummary>
    <div className="grid gap-3 pb-3">{group.claims.map((claim,i)=><div key={i} className="grid gap-1"><p className="text-sm leading-relaxed wrap-anywhere">{claim.text}</p><ul aria-label="Sources" className="grid text-xs">{claim.sources.map(source=><li key={source.label}><Source source={source}/></li>)}</ul></div>)}</div>
   </details>)}
  </div>
  {!groups.some(group=>group.key==="historical")&&<p className="text-xs text-fg-secondary">The cited literary accounts do not establish independent historical verification; this entry is not an archaeological finding.</p>}
  {!!entry.related?.length&&<div><h3 className="text-sm font-medium">Related entries</h3><ul className="mt-1 divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">{entry.related.map(rel=><li key={rel.id}><Link href={encyclopediaHref(rel.id)} prefetch={false} className="grid min-h-11 gap-1 rounded-lg p-2.5 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="text-sm font-medium">{rel.label}</span><span className="text-xs text-fg-secondary">{rel.relationship}</span></Link></li>)}</ul></div>}
 </section>;
}
