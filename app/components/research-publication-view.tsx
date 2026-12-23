import type {ResearchSnapshot} from "@/lib/public-research";
import {timelineDate} from "@/lib/project-timelines";
import {mapPosition,naturalEarthSource,type MapRegion} from "@/lib/research-maps";
import mapLand from "@/data/research/map-land.json";
export function ResearchPublicationView({snapshot}:{snapshot:ResearchSnapshot}){
 if(snapshot.kind==="timeline")return <section className="grid gap-3"><h2 className="wrap-anywhere text-xl font-semibold" dir="auto">{snapshot.title}</h2>{!snapshot.events.length?<p>No events.</p>:<ol className="grid divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-4">{snapshot.events.map(({value,attribution,sourceUrl},i)=><li key={i} className="grid gap-1 py-3"><h3 className="font-semibold wrap-anywhere" dir="auto">{value.title}</h3><p className="text-sm">{timelineDate(value,"modern")} · {timelineDate(value,"hebrew")}</p>{(value.group||value.opinion)&&<p className="text-sm wrap-anywhere" dir="auto">{[value.group,value.opinion].filter(Boolean).join(" · ")}</p>}<p className="text-xs text-fg-secondary wrap-anywhere">{attribution}</p>{sourceUrl&&<a className="inline-flex min-h-11 items-center underline text-md-primary text-sm w-fit" href={sourceUrl} rel="noreferrer">Source reference</a>}</li>)}</ol>}</section>;
 const regions=mapLand.regions as MapRegion[];
 return <section className="grid min-w-0 gap-4"><h2 className="wrap-anywhere text-xl font-semibold" dir="auto">{snapshot.title}</h2>{regions.map(region=>{
  const positions=snapshot.points.map(point=>mapPosition(region,point));
  if(!positions.some(Boolean))return null;
  return <figure key={region.id} className="grid gap-2 min-w-0"><figcaption className="font-medium">{region.label}</figcaption><svg role="img" aria-label={region.label+" map. Numbered locations are described below."} viewBox={`0 0 ${region.width} ${region.height}`} className="w-full rounded-xl bg-md-surface-container text-fg-secondary">
  {region.paths.map((d,i)=><path key={i} d={d} className="fill-md-surface-high stroke-fg-secondary" strokeWidth=".5"/>)}
  {snapshot.routes.flatMap((route,i)=>route.waypoints.slice(1).map((index,j)=>{const a=positions[route.waypoints[j]],b=positions[index];return a&&b?<line key={`${i}-${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="stroke-md-primary" strokeWidth="2" strokeDasharray={route.style==="dash"?"7 4":route.style==="dot"?"2 4":undefined}/>:null;}))}
  {positions.map((xy,i)=>xy?<g key={i}><circle cx={xy[0]} cy={xy[1]} r="7" className="fill-md-surface-container stroke-fg-primary"/><text x={xy[0]} y={xy[1]} dy=".34em" textAnchor="middle" fontSize="9" className="fill-fg-primary">{i+1}</text></g>:null)}
  </svg></figure>;
 })}<p className="text-xs text-fg-secondary">{naturalEarthSource.attribution} · {naturalEarthSource.license}. Coordinates outside mapped regions are included below.</p>
 <section className="rounded-xl bg-md-surface-container px-3"><h3 className="py-3 text-sm font-medium">Map sources and attribution</h3><ul className="grid gap-1 pb-3 text-sm text-fg-secondary">
 <li><a className="inline-flex min-h-11 items-center underline" href={naturalEarthSource.url} rel="noreferrer">Natural Earth, public domain</a></li>
 <li><a className="inline-flex min-h-11 items-center underline" href="https://github.com/openbibleinfo/Bible-Geocoding-Data/blob/7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f/readme.md" rel="noreferrer">OpenBible.info Bible Geocoding Data</a> · <a className="inline-flex min-h-11 items-center underline" href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">CC BY 4.0</a> (adapted for project maps)</li>
 <li><a className="inline-flex min-h-11 items-center underline" href="https://www.wikidata.org/wiki/Wikidata:Licensing" rel="noreferrer">Wikidata contributors, CC0</a></li>
 </ul></section>
 <ol className="grid divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-4">{snapshot.points.map((point,i)=><li key={i} className="grid min-w-0 gap-1 py-3"><h3 className="font-semibold wrap-anywhere" dir="auto">{i+1}. {point.label}</h3><p className="text-sm">{point.icon} · {point.latitude}, {point.longitude}</p><p className="text-xs text-fg-secondary wrap-anywhere">{point.attribution}</p></li>)}</ol>
 {snapshot.routes.length>0&&<section className="grid gap-2"><h3 className="font-semibold">Travel routes</h3><ol className="grid gap-2">{snapshot.routes.map((route,i)=><li key={i} className="rounded-xl bg-md-surface-container p-3"><p className="font-medium wrap-anywhere" dir="auto">{route.label} ({route.style})</p><p className="text-sm wrap-anywhere">{route.waypoints.map(w=>`${w+1}. ${snapshot.points[w].label}`).join(" → ")}</p></li>)}</ol><p className="text-sm text-fg-secondary">Routes are project-authored illustrations, not verified historical travel paths.</p></section>}
 </section>;
}
