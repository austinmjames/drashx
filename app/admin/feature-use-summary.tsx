import {featureAreas,type FeatureUseReport} from "@/lib/feature-use";
/** Page openings by area, from our own server's totals. Hidden until the switch is on. */
export function FeatureUseSummary({report}:{report:FeatureUseReport|null}){
 if(!report)return null;
 const highest=Math.max(1,...report.rows.map(row=>row.uses??0));
 return <section aria-labelledby="feature-use-heading" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
  <h2 id="feature-use-heading" className="text-lg font-semibold">Most opened areas</h2>
  <p className="text-xs text-fg-secondary">{report.from} – {report.to}, whole weeks (UTC). Times opened or refreshed by anyone who allowed analytics, our own accounts included. Weeks under 10 are left out.</p>
  {report.rows.length?<ol className="grid gap-3">{report.rows.map(({area,uses})=><li key={area} className="grid min-w-0 gap-1" data-feature-use={area}>
   <div className="flex items-center justify-between gap-3 text-sm"><span>{featureAreas[area]}</span><span className="font-medium tabular-nums">{uses===null?"Under 10 a week":uses.toLocaleString("en-US")}</span></div>
   <div className="h-2 overflow-hidden rounded-full bg-md-surface-high" aria-hidden="true"><div className="h-full rounded-full bg-md-primary" style={{width:`${100*(uses??0)/highest}%`}}/></div>
  </li>)}</ol>:<p className="text-sm text-fg-secondary">No complete week yet.</p>}
 </section>;
}
