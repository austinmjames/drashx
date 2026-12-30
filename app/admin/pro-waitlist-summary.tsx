import {waitlistInterests,isWaitlistInterest,type WaitlistReport} from "@/lib/pro-waitlist";
const fmt=(n:number)=>n.toLocaleString("en-US");
export function ProWaitlistSummary({report}:{report:WaitlistReport|null}){
 if(!report||(!report.available&&!report.total))return null;
 return <section aria-labelledby="pro-waitlist-heading" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3">
   <h2 id="pro-waitlist-heading" className="text-lg font-semibold">Pro waitlist</h2>
   <div className="flex flex-wrap items-baseline gap-2"><span className="text-2xl font-semibold tabular-nums" data-stat="Pro waitlist external">{fmt(report.external)}</span><span className="text-sm">not marked internal/test</span></div>
   <p className="text-xs text-fg-secondary">{fmt(report.total)} total · {fmt(report.internal)} marked internal/test excluded. Other accounts are not independently verified as external. Active signups, all time.{!report.available?" New joins are paused.":""}</p>
   {Object.keys(report.interests).length>0&&<ul className="grid gap-1 text-sm">{Object.entries(report.interests).sort(([a],[b])=>a.localeCompare(b)).map(([key,n])=><li className="flex min-w-0 justify-between gap-2" key={key}><span>{isWaitlistInterest(key)?waitlistInterests[key]:"Not specified"}</span><span className="tabular-nums">{fmt(n)}</span></li>)}</ul>}
 </section>;
}
