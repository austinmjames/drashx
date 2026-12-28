import Link from "next/link";
import { DisclosureSummary } from "./disclosure-summary";
import { publicWorkPath, type WorkSummary } from "@/lib/public-work-publication";

/** Only receives the existing public, owner-enabled project-work projection. */
export function PublicWorkSelector({works,current}:{works:WorkSummary[];current:WorkSummary}){
 if(!works.some(work=>work.id!==current.id))return null;
 const entries=works.some(work=>work.id===current.id)?works:[current,...works];
 const content=<nav aria-label="Browse published project work" className="grid min-w-0 gap-3">
  {([['commentary','Commentary'],['article','Articles']] as const).map(([kind,label])=>{
   const group=entries.filter(work=>work.kind===kind);if(!group.length)return null;
   return <div className="grid gap-1 min-w-0" key={kind}><h3 className="px-2 text-xs font-semibold text-fg-secondary">{label} ({group.length})</h3><ul className="grid gap-1">{group.map(work=><li key={work.id}><Link href={publicWorkPath(work.id)} aria-current={work.id===current.id?"page":undefined} className={"block rounded-xl p-2 hover:bg-md-surface-high focus-visible:outline-2 "+(work.id===current.id?"bg-md-surface-high font-semibold":"")}><span dir="auto" className="block wrap-anywhere">{work.title}</span><span className="text-xs text-fg-secondary">{work.reference}</span></Link></li>)}</ul></div>;
  })}
 </nav>;
 return <>
  <details className="lg:hidden min-w-0 rounded-2xl bg-md-surface-container px-3"><DisclosureSummary>Browse published work ({entries.length})</DisclosureSummary><div className="max-h-[50vh] overflow-auto pb-3">{content}</div></details>
  <aside className="hidden lg:grid lg:sticky lg:top-20 min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-3" aria-label="Published project works"><h2 className="px-2 font-semibold">Browse published work</h2><div className="max-h-[65vh] overflow-auto">{content}</div></aside>
 </>;
}
