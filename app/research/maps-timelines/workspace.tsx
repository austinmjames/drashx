"use client";
import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";
import { SearchField } from "@/app/components/search-field";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import {useState,useMemo,useRef,useEffect} from "react";
import {researchNameLabel} from "@/lib/research-display";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {CalendarRange,ChevronLeft,ChevronRight,MapPin,Map,Check,ExternalLink,Maximize2,Minimize2,PanelRightClose,PanelRightOpen,Plus} from "lucide-react";
import {entityHref} from "@/lib/research-entities";
import {filterMapPlaces,jerusalemCoordinateSource,mapPosition,naturalEarthSource,type MapPlace,type MapRegion} from "@/lib/research-maps";
import {fitMapViewport,mapViewportDefault,spreadViewport} from "@/lib/research-map-viewport";
import {actionButtonClass} from "@/app/components/action-button";
import {useWorldViewport,WorldMapSvg} from "@/app/components/world-map";
import {MapButton} from "@/app/components/map-button";
import {MapLayers} from "@/app/components/map-layers";
import {useMapView,useRememberedPosition} from "./map-view";
import {useFullPage} from "./full-page";
import {TerrainCredit,TerrainLabels,TerrainLayer,useMapTerrain} from "@/app/components/map-terrain";
import {Timeline,type ResearchEvent,type TimelineView} from "./timeline";
import {everyEvent} from "@/lib/timeline-search";
import {AddedPlaces,useMapDraft,type MapDraft} from "./added-places";
import {mapDraftLimit} from "@/lib/map-draft";
import {zoomLimitAt} from "@/lib/map-terrain";
type Props={resource?:"map"|"timeline";world:MapRegion;regions:MapRegion[];places:MapPlace[];initialPlace:string|null;initialView:"map"|"timeline";events:ResearchEvent[];/** The religion the timeline opens on; empty for all. */initialTradition:string;/** Project maps are switched on, so places can be gathered and saved. */canSave?:boolean;/** Project timelines are switched on. */canAddEvents?:boolean};
const button=actionButtonClass("tonal");
const seg=`${segmentClass} shrink-0 px-2`;
const link="inline-flex min-h-11 items-center gap-2 text-sm text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring";
const pageSize=16;
function PlaceMap({world,regions,places,initialPlace,gathered,canSave}:{gathered:MapDraft;canSave:boolean;world:MapRegion;regions:MapRegion[];places:MapPlace[];initialPlace:string|null}){
 const initial=places.find(p=>p.id===initialPlace);
 const at=(p:MapPlace|undefined)=>(p?.locations??[]).flatMap(point=>{const xy=mapPosition(world,point);return xy?[xy]:[];});
 const [draft,setDraft]=useState(initial?researchNameLabel(initial.name):""),[query,setQuery]=useState(initial?researchNameLabel(initial.name):""),[page,setPage]=useState(1),[selected,setSelected]=useState<string|null>(initialPlace);
 const viewport=useWorldViewport(world,initial?fitMapViewport(at(initial),world.width,world.height):mapViewportDefault,mapViewportDefault,zoomLimitAt,true),{off,panel,change}=useMapView(),terrain=useMapTerrain(viewport,!off.includes("terrain"));
 useRememberedPosition(viewport,!initialPlace);
 const matches=useMemo(()=>filterMapPlaces(places,world,query),[places,world,query]);
 const visible=matches.slice((page-1)*pageSize,page*pageSize),detail=places.find(p=>p.id===selected),markers=visible.flatMap((place,index)=>place.locations.flatMap(point=>{const xy=mapPosition(world,point);return xy?[{place,point,xy,index:index+1}]:[];}));
 const [full,setFull]=useState(false),sectionRef=useRef<HTMLElement>(null),setPanel=(open:boolean)=>{if(open!==panel)change({panel:open});},resultsRef=useRef<HTMLDivElement>(null),detailRef=useRef<HTMLElement>(null),moveFocus=useRef(false);
 useEffect(()=>{if(selected&&resultsRef.current)resultsRef.current.scrollTop=0;if(moveFocus.current&&detailRef.current){moveFocus.current=false;detailRef.current.focus({preventScroll:true});detailRef.current.scrollIntoView({block:"nearest"});}},[selected]);
 useFullPage(sectionRef,full,()=>setFull(false));
 const focusOn=(p:MapPlace|undefined)=>{const points=at(p);if(points.length)viewport.fit(points);};
 const choose=(p:MapPlace,fromList=false)=>{setPanel(true);if(fromList){if(p.id===selected&&detailRef.current){detailRef.current.focus({preventScroll:true});detailRef.current.scrollIntoView({block:"nearest"});}else moveFocus.current=true;}setSelected(p.id);focusOn(p);};
 function search(){const next=draft.trim();setQuery(next);setPage(1);setSelected(null);if(next)focusOn(filterMapPlaces(places,world,next).find(p=>p.locations.length));else viewport.reset();}
 const {unit,view}=viewport,added=canSave?gathered.items:[],shown=(layer:"area"|"peak"|"water"|"place")=>!off.includes(layer),kept=(placeId:string,modernId:string)=>added.find(p=>p.catalogId===placeId&&p.modernId===modernId);
 // Added places stay on the map whatever the list shows.
 const others=added.flatMap(item=>{const xy=mapPosition(world,item.point);return xy&&!markers.some(m=>m.place.id===item.catalogId&&m.point.modernId===item.modernId)?[{...item,xy}]:[];});
 // Pins that cover each other spread out first; a pin on its own opens its place.
 const press=(place:MapPlace,xy:[number,number])=>{const spread=spreadViewport(view,xy,markers.map(m=>m.xy),26*unit,world.width,world.height);if(spread)viewport.fit(spread);else choose(place);};
 const names=[...markers.map(m=>({name:researchNameLabel(m.place.name),xy:m.xy,first:m.place.id===selected})),...others.map(m=>({name:researchNameLabel(m.place.name),xy:m.xy,first:m.place.id===selected}))].sort((a,b)=>Number(b.first)-Number(a.first));
 const credits=<p className="text-xs text-fg-secondary">Modern geography. <a className="text-md-primary underline" href={naturalEarthSource.rightsEvidence} target="_blank" rel="noreferrer">Made with Natural Earth</a>.<TerrainCredit terrain={terrain} areas={shown("area")}/> Place names adapted from STEPBible TIPNR (CC BY 4.0); associations from OpenBible.info (CC BY 4.0); eligible coordinates from Wikidata (CC0). <Link className="text-md-primary underline" href="/legal/attributions">Source credits</Link>.</p>;
 // Full screen: the map takes the whole window. On a phone the list keeps to the bottom part and scrolls there.
 return <section ref={sectionRef} role={full?"dialog":undefined} aria-modal={full||undefined} className={"grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 "+(full?"fixed inset-0 z-50 bg-canvas pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))]":"")} aria-label="Biblical map">
  <div className={"grid min-w-0 grid-cols-[minmax(0,1fr)] lg:gap-3 lg:grid-rows-[auto_minmax(0,1fr)] "+(full?"min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-2 ":"gap-3 lg:h-[calc(100dvh-13rem)] lg:min-h-[30rem] ")+(panel?"lg:grid-cols-[minmax(0,1fr)_min(20rem,42%)] xl:grid-cols-[minmax(0,1fr)_min(23rem,42%)]":"")}>
  <form role="search" aria-label="Map places" className={"min-w-0 lg:col-start-2 lg:row-start-1 "+(panel?"":"lg:hidden")} onSubmit={e=>{e.preventDefault();search();}}><SearchField label="Find a place" value={draft} onChange={e=>setDraft(e.target.value)}/></form>
   <div className={"relative min-w-0 overflow-hidden rounded-2xl "+(full?"min-h-0 ":"aspect-[5/4] sm:aspect-[8/5] ")+"lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:aspect-auto lg:min-h-0"}><WorldMapSvg className={terrain.data?"dx-map-physical":""} viewport={viewport} regions={regions} label="Map of possible modern locations; numbered markers match the place list">
     <TerrainLayer terrain={terrain}/><TerrainLabels terrain={terrain} markers={[...markers,...others].map(m=>m.xy)} kinds={(["area","peak","water"] as const).filter(shown)} places={shown("place")?names:[]}/>
     {others.map(({id,place,label,xy})=><g key={id} data-added={place.id} transform={`translate(${xy.join(" ")}) scale(${unit})`} className="cursor-pointer" aria-hidden="true" onClick={()=>{if(!viewport.wasDragged())choose(place);}}><title>{label}</title><circle r="22" fill="transparent"/><circle r="7" fill="var(--text-primary)" stroke="var(--bg-surface)" strokeWidth="2"/></g>)}
     {[...markers].sort((a,b)=>Number(a.place.id===selected)-Number(b.place.id===selected)).map(({place,point,xy,index})=>{const active=selected===place.id,held=!!kept(place.id,point.modernId);return <g key={place.id+point.modernId} transform={`translate(${xy.join(" ")}) scale(${unit})`} onClick={()=>{if(!viewport.wasDragged())press(place,xy);}} className="cursor-pointer" aria-hidden="true" data-marker={place.id} data-added={held?place.id:undefined}><title>{`${researchNameLabel(place.name)}: ${researchNameLabel(point.name)}`}</title><circle r="22" fill="transparent"/><circle r={active?14:11} fill={active?"var(--md-sys-color-primary)":held?"var(--text-primary)":"var(--bg-surface)"} stroke={held&&!active?"var(--bg-surface)":"var(--md-sys-color-primary)"} strokeWidth={active?2.5:1.5}/><text textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="bold" fill={active?"var(--md-sys-color-on-primary)":held?"var(--bg-surface)":"var(--md-sys-color-primary)"}>{index}</text></g>;})}
     <g aria-hidden="true" transform={`translate(${view.x+20*unit} ${view.y+25*unit}) scale(${unit})`} fill="var(--md-sys-color-on-primary-container)"><path d="M0,-15 L-5,0 L5,0Z"/><text x="0" y="16" textAnchor="middle" fontSize="14">N</text></g>
    </WorldMapSvg><div className="absolute end-1 top-1 flex flex-col">
     <MapButton label={panel?"Hide places":"Show places"} Icon={panel?PanelRightClose:PanelRightOpen} flip aria-expanded={panel} aria-controls="map-places" onClick={()=>setPanel(!panel)} className={full?"":"max-lg:hidden"}/>
     <MapButton label={full?"Exit full screen":"Full screen"} Icon={full?Minimize2:Maximize2} onClick={()=>setFull(!full)}/>
     <MapLayers off={off} onChange={next=>change({off:next})}/></div></div>
   <div id="map-places" ref={resultsRef} className={"dx-scroll grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto "+(full?"max-lg:max-h-[38dvh] max-lg:overflow-y-auto ":"")+(panel?"":full?"hidden":"lg:hidden")}>
    {canSave&&<AddedPlaces draft={gathered} onChoose={place=>choose(place,true)}/>}
    {detail&&<section ref={detailRef} tabIndex={-1} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring" aria-label="Selected place" aria-live="polite"><div className="flex min-w-0 items-start gap-2"><MapPin className="mt-0.5 size-5 shrink-0 text-fg-secondary" aria-hidden="true"/><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold [overflow-wrap:anywhere]">{researchNameLabel(detail.name)}</h2><p className="text-sm text-fg-secondary [overflow-wrap:anywhere]">{detail.description||"Biblical place"}</p></div></div>
     {detail.locations.length?<><p className="text-sm text-fg-secondary">{detail.locations.length} mapped {detail.locations.length===1?"candidate":"candidates"}{detail.associationCount>detail.locations.length?` of ${detail.associationCount} recorded associations`:""}. These are approximate modern locations, not confirmed ancient boundaries.</p><ul className="divide-y divide-border-subtle">{detail.locations.map(point=>{const held=kept(detail.id,point.modernId);return <li key={point.modernId} className="relative py-2 pe-12 text-sm">{canSave&&<span className="absolute end-0 top-0"><button type="button" aria-pressed={!!held} aria-label={`Add ${researchNameLabel(point.name)} to your map`} title={held?"Added":"Add to map"} disabled={!held&&added.length>=mapDraftLimit} className={actionButtonClass("quiet",true)} onClick={()=>held?gathered.remove(held.id):gathered.add(detail.id,point.modernId)}>{held?<Check className="size-5" aria-hidden="true"/>:<Plus className="size-5" aria-hidden="true"/>}</button></span>}<p className="font-medium">{researchNameLabel(point.name)}</p><p className="text-fg-secondary">{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p><a className={link} target="_blank" rel="noreferrer" href={detail.supplemental?jerusalemCoordinateSource:"https://www.wikidata.org/wiki/"+point.wikidataId}>Coordinate source <ExternalLink className="size-3" aria-hidden="true"/></a></li>;})}</ul></>:<p className="text-sm">No eligible mapped coordinate is available. The source record remains accessible.</p>}
     <div className="flex flex-wrap gap-3"><Link href={entityHref(detail.id)} className={link}>View {detail.referenceCount} verse references <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>{detail.geographyId&&<a className={link} href={`https://www.openbible.info/geo/ancient/${detail.geographyId}/${detail.geographySlug}`} target="_blank" rel="noreferrer">Location evidence <ExternalLink className="size-3" aria-hidden="true"/></a>}</div>
    </section>}
   <section className="grid min-w-0 gap-2" aria-label="Map place list"><p role="status" className="text-sm text-fg-secondary">{matches.length.toLocaleString("en-US")} {matches.length===1?"place":"places"}</p>{!visible.length?<p className="rounded-2xl bg-md-surface-container p-4 text-sm">No places match. Try another spelling.</p>:<ol className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{visible.map((p,i)=><li key={p.id}><button type="button" aria-pressed={selected===p.id} onClick={()=>choose(p,true)} className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl p-2 text-start hover:bg-md-surface-high aria-pressed:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold text-fg-secondary">{i+1}</span><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium [overflow-wrap:anywhere]">{researchNameLabel(p.name)}</span><span className="text-xs text-fg-secondary [overflow-wrap:anywhere]">{p.description||"Biblical place"} · {p.locations.length?`${p.locations.length} candidate${p.locations.length===1?"":"s"}`:"No mapped point"}</span></span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></button></li>)}</ol>}
   {matches.length>pageSize&&<nav aria-label="Map result pages" className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={button} disabled={page===1} onClick={()=>{setPage(p=>p-1);setSelected(null);}}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Previous</button><span className="text-xs text-fg-secondary">Page {page} of {Math.ceil(matches.length/pageSize)}</span><button type="button" className={button} disabled={page*pageSize>=matches.length} onClick={()=>{setPage(p=>p+1);setSelected(null);}}>Next<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></button></nav>}
   </section>
   {full&&credits}
   </div>
  </div>
  {!full&&credits}
 </section>;
}
export function MapsTimelines(props:Props){
 const [view,setView]=useState(props.initialView),[initialPlace,setInitialPlace]=useState(props.initialPlace),[mapKey,setMapKey]=useState(0),draft=useMapDraft(props.places),[timeline,setTimeline]=useState<TimelineView>({...everyEvent,tradition:props.initialTradition,calendar:"common"});
 const router=useRouter();
 const openMap=(p:string)=>{if(props.resource==="timeline"){router.push("/research/maps?place="+encodeURIComponent(p.replace(":","-")));return;}setInitialPlace(p);setMapKey(key=>key+1);setView("map");};
 return <main className={pageFrame("workspace")}><PageHeader title={props.resource==="map"?"Maps":props.resource==="timeline"?"Timeline":"Maps and timelines"} back={{href:"/research/resources",label:"Back to Resources"}} actions={!props.resource?<div role="group" aria-label="Research view" className={`${segmentTrackClass} grid grid-cols-2`}><button type="button" title="Maps" aria-pressed={view==="map"} className={seg+" inline-flex items-center justify-center gap-2"} onClick={()=>setView("map")}><Map className="size-4" aria-hidden="true"/><span className="max-sm:sr-only">Maps</span></button><button type="button" title="Timelines" aria-pressed={view==="timeline"} className={seg+" inline-flex items-center justify-center gap-2"} onClick={()=>setView("timeline")}><CalendarRange className="size-4" aria-hidden="true"/><span className="max-sm:sr-only">Timelines</span></button></div>:undefined}/>{props.resource!=="timeline"&&<div hidden={view!=="map"}><PlaceMap key={mapKey} gathered={draft} canSave={props.canSave??false} world={props.world} regions={props.regions} places={props.places} initialPlace={initialPlace}/></div>}{props.resource!=="map"&&<div hidden={view!=="timeline"}><Timeline canAdd={props.canAddEvents} view={timeline} setView={setTimeline} events={props.events} places={props.places} openMap={openMap}/></div>}</main>;
}
