"use client";
import Link from "next/link";
import {useEffect,useEffectEvent,useMemo,useRef,useState} from "react";
import {ArrowRight,Plus,ChevronDown,ChevronLeft,ChevronRight,ExternalLink,MapPin,Baby,Skull,Flag,Shield,CircleX,Crown,ScrollText,MessageSquare,BookOpen,UsersRound,Footprints,Hammer,Dot,Landmark,Coins,Lightbulb,BookMarked,TriangleAlert,Handshake,X} from "lucide-react";
import {SearchField} from "@/app/components/search-field";
import {actionButtonClass} from "@/app/components/action-button";
import {ModalDialog} from "@/app/components/modal-dialog";
import {semanticIcons} from "@/app/components/semantic-icons";
import {Switch} from "@/app/components/switch";
import {ChoiceChips} from "@/app/components/choice-chips";
import {ChoiceTree} from "@/app/components/choice-tree";
import {segmentClass} from "@/app/components/segment-class";
import {RetryButton} from "@/app/components/retry-button";
import {SelectMenu} from "@/app/components/select-menu";
import {Skeleton} from "@/app/components/skeleton";
import {StatusLine} from "@/app/components/status-line";
import {StatusNotice} from "@/app/components/status-notice";
import {entityHref} from "@/lib/research-entities";
import {regionNames,timelineEventTypes,timelineRegionGroups,type TimelineEventType,type TimelineRegion} from "@/lib/timeline-facets";
import {timelineEventKindLabels,type TimelineEventKind} from "@/lib/timeline-event-kind";
import {eventDate,eventPeriod,timelineGroups,everyEvent,filterEvents,filtersOn,nearestEvent,parseYear,timelineTimes,timelineAvailableRegions,timelineAvailableTypes,timelineAvailableTraditions,timelineDateBases,dateBasisLabels,timelineDateChoices,isPlacedEvent,timelineDatePage,timelineDateWindow,type DateChoice,type Calendar} from "@/lib/timeline-search";

import type {TimelineChoices} from "@/lib/timeline-filter-address";
import type {ReaderNaming} from "@/lib/reader-names";
import {loadTimelineDetail,searchTimeline,type TimelineDetail,type TimelineListEvent} from "@/lib/timeline-client";
import {AddToTimeline,type AddedTo} from "./add-to-timeline";

const link="inline-flex min-h-11 items-center gap-2 text-sm text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring";
const track="relative isolate grid min-w-0 gap-2 before:pointer-events-none before:absolute before:inset-y-0 before:start-[4.875rem] before:w-px before:bg-md-primary sm:before:start-[8.875rem]";
const markers:Record<TimelineEventKind,typeof Dot>={birth:Baby,death:Skull,revolt:Flag,conflict:Shield,destruction:CircleX,ruler:Crown,prophet:MessageSquare,law:ScrollText,writing:BookOpen,council:UsersRound,journey:Footprints,building:Hammer,political:Landmark,trade:Coins,science:Lightbulb,religious:BookMarked,crisis:TriangleAlert,culture:Handshake,event:Dot};
function References({refs}:{refs:TimelineDetail["refs"]}){return refs.length>0&&<div className="flex flex-wrap gap-x-3">{refs.map(r=><Link prefetch={false} key={r.id} href={r.href} className={link}>{r.label}</Link>)}</div>;}

/** What to show and how years read. Kept by the page, so a look at the map does not undo it. */
export type TimelineView=TimelineChoices;
const {filter:FilterIcon,cite:SourcesIcon}=semanticIcons;
function FilterSheet({view,traditions,regions,types,count,change,onClose}:{view:TimelineView;traditions:string[];regions:readonly TimelineRegion[];types:readonly TimelineEventType[];count:number;change:(next:Partial<TimelineView>)=>void;onClose:()=>void}){
 const pick=(label:string,value:string,options:{value:string;label:string}[],set:(value:string)=>void)=><div className="grid gap-1"><span aria-hidden="true" className="text-sm font-medium">{label}</span><SelectMenu label={label} fullWidth value={value} options={options} onChange={set}/></div>;
 return <ModalDialog title="Filter" sheet closeLabel="Close" onClose={onClose} footer={<div className="flex min-h-11 w-full items-center justify-between gap-2 border-t border-border-subtle pt-2"><p role="status" className="text-sm text-fg-secondary">{count} {count===1?"event":"events"}</p>{filtersOn(view)>0&&<button type="button" onClick={()=>change(everyEvent)} className={`${actionButtonClass("quiet")} -me-2`}>Clear filters</button>}</div>}><div className="grid gap-3 pb-2">
  <ChoiceChips label="Religion" all="All religions" value={view.traditions} options={traditions.map(value=>({value,label:value}))} onChange={traditions=>change({traditions})}/>
  {types.length>0&&<ChoiceChips label="Event type" all="All types" value={view.types} options={timelineEventTypes.flatMap(({id,label})=>types.includes(id)?[{value:id,label}]:[])} onChange={types=>change({types})}/>}
  {regions.length>0&&<ChoiceTree label="Region" value={view.regions} onChange={regions=>change({regions})} groups={timelineRegionGroups.flatMap(({id,label,regions:inside})=>{const options=(inside as readonly {id:TimelineRegion;label:string}[]).flatMap(({id,label})=>regions.includes(id)?[{value:id,label}]:[]);return options.length?[{id,label,options}]:[];})}/>}
  {pick("Time",view.time,[{value:"",label:"Any time"},...timelineTimes.map(({value,label})=>({value,label}))],time=>change({time}))}
  {pick("Dates",view.dates??"both",[...timelineDateChoices],dates=>change({dates:dates as DateChoice}))}
  <p className="text-xs text-fg-secondary">Choose between linked alternative dates. Events with only one dating remain visible.</p>
  {pick("Calendar",view.calendar,[{value:"common",label:"BCE / CE"},{value:"hebrew",label:"Hebrew years"}],calendar=>change({calendar:calendar as Calendar}))}
  {view.calendar==="hebrew"&&<p className="text-xs text-fg-secondary">Dates converted from BCE / CE may span two Hebrew years. Traditional dates keep their own reckoning.</p>}
  <Switch inline label="Matters of belief" checked={view.beliefs} onChange={beliefs=>change({beliefs})}/>
 </div></ModalDialog>;
}

export function Timeline({canAdd=false,active=true,events,naming,mapPlaceIds,openMap,view,setView}:{naming:ReaderNaming;/** Project timelines are switched on, so events can be added to one. */canAdd?:boolean;active?:boolean;view:TimelineView;setView:(view:TimelineView)=>void;events:TimelineListEvent[];mapPlaceIds:readonly string[];openMap:(p:string)=>void}){
 const [draft,setDraft]=useState(""),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[expanded,setExpanded]=useState<ReadonlySet<string>>(new Set()),[sourcesOf,setSourcesOf]=useState<(TimelineListEvent&TimelineDetail)|null>(null),[adding,setAdding]=useState<TimelineListEvent|null>(null),[added,setAdded]=useState<(AddedTo&{event:string})|null>(null),[jump,setJump]=useState({id:"",count:0}),[target,setTarget]=useState(""),[page,setPage]=useState(0),pageFocus=useRef(false),lastHash=useRef<string|null>(null),firstCard=useRef<HTMLLIElement>(null),card=useRef<HTMLLIElement>(null),top=useRef<HTMLElement>(null),filterButton=useRef<HTMLButtonElement>(null);
 // Texts and sources come from the server when a card opens, and words are looked for there (AUS-323).
 const [details,setDetails]=useState<Readonly<Record<string,TimelineDetail|"failed"|"retrying">>>({}),[hits,setHits]=useState<ReadonlySet<string>|null>(null),[looking,setLooking]=useState(false),[failed,setFailed]=useState(""),turn=useRef(0);
 const keep=(id:string,value:TimelineDetail|"failed"|"retrying")=>setDetails(old=>({...old,[id]:value}));
 function loadDetail(id:string){
  const has=details[id];if(has&&has!=="failed")return;
  if(has)keep(id,"retrying");
  loadTimelineDetail(id,naming).then(detail=>keep(id,detail),()=>keep(id,"failed"));
 }
 /** Leaves any search that is still on its way. */
 const stopSearch=()=>{turn.current++;setLooking(false);setFailed("");setHits(null);};
 const {calendar,traditions:chosen}=view,used=filtersOn(view),filterLabel=used?`Filter timeline, ${used} on`:"Filter timeline",toStart=()=>{if(top.current&&top.current.getBoundingClientRect().top<0)top.current.scrollIntoView({block:"start"});},change=(next:Partial<TimelineView>)=>{
  const updated={...view,...next},newYear=parseYear(query,updated.calendar);
  const matches=filterEvents(events,updated).filter(e=>isPlacedEvent(e)&&(newYear||!hits||hits.has(e.id)));
  setPage(timelineDatePage(matches,newYear?nearestEvent(matches,newYear)?.id??null:target||null));
  setView(updated);toStart();
 };
 const {dateBases,traditions,regions,types,byId,mapped}=useMemo(()=>({
  dateBases:timelineDateBases(events),traditions:timelineAvailableTraditions(events),regions:timelineAvailableRegions(events),types:timelineAvailableTypes(events),byId:new Map(events.map(e=>[e.id,e])),mapped:new Set(mapPlaceIds)
 }),[events,mapPlaceIds]);
 const year=parseYear(query,calendar),only=year?null:hits;
 const {shown,dated,before,undated}=useMemo(()=>{
  const kept=filterEvents(events,view),shown=only?kept.filter(e=>only.has(e.id)):kept;
  return {shown,...timelineGroups(shown)};
 },[events,only,view]);
 const picked=year?nearestEvent(dated,year):target?shown.find(e=>e.id===target)??null:null;
 const pageWindow=timelineDateWindow(dated,page);
 const showPage=(index:number)=>{pageFocus.current=true;setPage(index);};
 useEffect(()=>{
  if(!pageFocus.current)return;pageFocus.current=false;
  firstCard.current?.focus({preventScroll:true});firstCard.current?.scrollIntoView({block:"start"});
 },[pageWindow.page]);
 function pageControls(position:"top"|"bottom"){
  if(pageWindow.pages<=1)return null;
  return <nav aria-label={position==="top"?"Timeline dates":"More timeline dates"} className="flex min-w-0 flex-wrap items-center justify-between gap-1">
   <button type="button" disabled={pageWindow.page===0} onClick={()=>showPage(pageWindow.page-1)} className={actionButtonClass("quiet")}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Earlier</button>
   <span className="text-xs text-fg-secondary" data-timeline-range={position}>Dates {pageWindow.start+1}–{pageWindow.end} of {dated.length}</span>
   <button type="button" disabled={pageWindow.page+1===pageWindow.pages} onClick={()=>showPage(pageWindow.page+1)} className={actionButtonClass("quiet")}>Later<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></button>
  </nav>;
 }
 // What is on, each with the choices that remain without it.
 const pills:{label:string;next:Partial<TimelineView>}[]=[...chosen.map(name=>({label:name,next:{traditions:chosen.filter(other=>other!==name)}})),
  ...timelineEventTypes.filter(({id})=>view.types.includes(id)).map(({id,label})=>({label,next:{types:view.types.filter(other=>other!==id)}})),
  ...regionNames(view.regions,regions).map(({label,regions:gone})=>({label,next:{regions:view.regions.filter(region=>!gone.includes(region))}})),
  ...timelineTimes.filter(time=>time.value===view.time).map(({label})=>({label,next:{time:""}})),
  ...timelineDateChoices.filter(({value})=>value!=="both"&&value===view.dates).map(({label})=>({label:`Dates: ${label}`,next:{dates:"both" as const}})),
  ...(view.beliefs?[]:[{label:"No matters of belief",next:{beliefs:true}}])];
 // The pressed pill goes away, so focus stays on the filter button beside the search.
 const drop=(next:Partial<TimelineView>)=>{change(next);filterButton.current?.focus({preventScroll:true});};
 useEffect(()=>{if(!jump.count||!card.current)return;card.current.focus({preventScroll:true});card.current.scrollIntoView({block:"center"});},[jump]);
 // A year moves to its closest event and keeps the whole line in view; words narrow it.
 function search(text=draft){const next=text.trim(),newYear=parseYear(next,calendar);
  if(next&&!newYear){
   const asked=++turn.current;setLooking(true);setFailed("");
   searchTimeline(next).then(({ids})=>{if(asked!==turn.current)return;setLooking(false);setHits(new Set(ids));setQuery(next);setTarget("");setPage(0);toStart();},
    ()=>{if(asked!==turn.current)return;setLooking(false);setFailed(next);});
   return;
  }
  stopSearch();setQuery(next);setTarget("");
  if(newYear){const matches=filterEvents(events,view).filter(isPlacedEvent);setPage(timelineDatePage(matches,nearestEvent(matches,newYear)?.id??null));setJump(old=>({id:next,count:old.count+1}));}
  else {setPage(0);toStart();}
 }
 function toggle(id:string){if(!expanded.has(id))loadDetail(id);setExpanded(old=>{const next=new Set(old);if(!next.delete(id))next.add(id);return next;});}
 function goTo(id:string){
  loadDetail(id);stopSearch();setExpanded(old=>new Set(old).add(id));setDraft("");setQuery("");
  let next=view;
  if(!filterEvents(events,next).some(e=>e.id===id)){
   next=filterEvents(events,{...view,dates:"both"}).some(e=>e.id===id)?{...view,dates:"both"}:{...view,...everyEvent};
   setView(next);
  }
  setPage(timelineDatePage(filterEvents(events,next).filter(isPlacedEvent),id));setTarget(id);setJump(old=>({id,count:old.count+1}));
 }
 // Search results and shared hash links reach the same exact event even
 // when its card is outside the initial date window. No arbitrary selector.
 const followHash=useEffectEvent(()=>{
  const hash=window.location.hash.slice(1);
  if(lastHash.current===hash)return;lastHash.current=hash;
  if(!hash||hash.length>160)return;
  const event=events.find(e=>e.id.replace(":","-")===hash);
  if(event)goTo(event.id);
 });
 useEffect(()=>{
  if(!active)return;
  const listener=()=>followHash(),first=requestAnimationFrame(listener);window.addEventListener("hashchange",listener);
  return ()=>{cancelAnimationFrame(first);window.removeEventListener("hashchange",listener);};
 },[active]);
 const eventCard=(e:TimelineListEvent)=>{
  const here=e===picked,first=e===pageWindow.items[0],shut=!expanded.has(e.id),key=e.id.replace(":","-"),Title=isPlacedEvent(e)?"h2":"h3",kind=e.kind??"event",Marker=markers[kind],more=details[e.id],full=typeof more==="object"?more:null;
  const date=e.beforeCreation?"Undated":eventDate(e,calendar),basis=dateBases.get(e.id),hasLabels=!!basis||e.traditional||e.tradition&&(e.theology||chosen.length!==1);
  return <li key={e.id} id={key} ref={el=>{if(here)card.current=el;if(first)firstCard.current=el;}} tabIndex={here||first?-1:undefined} aria-current={here||undefined} data-timeline-event data-date-basis={basis} data-start-year={e.startYear??undefined} className="relative z-0 grid min-w-0 grid-cols-[4rem_1.75rem_minmax(0,1fr)] items-start scroll-mt-28 focus-visible:outline-2 focus-visible:outline-focus-ring sm:grid-cols-[8rem_1.75rem_minmax(0,1fr)]">
   <span data-timeline-date title={calendar==="hebrew"&&e.startYear!==null&&e.hebrewYear===undefined?"Converted from BCE / CE":undefined} className="min-w-0 wrap-anywhere pe-1 pt-3 text-end text-xs leading-4 text-fg-secondary sm:pe-2 sm:text-sm sm:leading-5">{date}</span>
   <span className="flex justify-center pt-2.5"><span data-event-kind={kind} role="img" aria-label={timelineEventKindLabels[kind]} title={timelineEventKindLabels[kind]} className={`relative grid size-6 shrink-0 place-items-center rounded-full border border-md-primary bg-canvas text-fg-secondary ${here?"!bg-md-primary !text-md-on-primary":""}`}><Marker className="size-3.5" aria-hidden="true"/></span></span>
   <article data-timeline-card className={`min-w-0 rounded-2xl ${here?"bg-md-surface-high":"bg-md-surface-container"}`}>
    {/* One target across the card header; the summary is a visual single line
        while the full source-backed description stays available on expansion. */}
    <div className="relative"><Title><button type="button" aria-label={e.title} aria-describedby={`${key}-description${hasLabels?` ${key}-labels`:""}`} aria-expanded={!shut} aria-controls={shut?undefined:`${key}-detail`} onClick={()=>toggle(e.id)} className={`grid min-h-11 w-full min-w-0 items-start rounded-2xl ps-2 text-start focus-visible:outline-2 focus-visible:outline-focus-ring sm:ps-3 ${canAdd?"grid-cols-[minmax(0,1fr)_2.75rem_2.75rem]":"grid-cols-[minmax(0,1fr)_2.75rem]"}`}>
      <span className="contents sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:gap-x-2 sm:gap-y-1 sm:py-2.5"><span className="min-w-0 font-medium text-fg-primary wrap-anywhere max-sm:order-1 max-sm:py-2.5">{e.title}</span>{hasLabels&&<span id={`${key}-labels`} data-timeline-qualifications className="min-w-0 wrap-anywhere text-xs font-normal leading-4 text-fg-secondary max-sm:order-4 max-sm:col-span-full max-sm:pe-2 max-sm:pb-1">{basis?<span>{dateBasisLabels[basis]}</span>:<>{e.traditional&&<span>Traditional date</span>}{e.traditional&&e.tradition&&(e.theology||chosen.length!==1)&&<span> · </span>}{e.tradition&&(e.theology||chosen.length!==1)&&<span>{e.theology?`${e.tradition} theology`:e.tradition}</span>}</>}</span>}</span>
      {canAdd&&<span className="w-11 shrink-0 max-sm:order-2"/>}<span className="grid size-11 shrink-0 place-items-center max-sm:order-3"><ChevronDown className={`size-5 text-fg-secondary transition-transform motion-reduce:transition-none ${shut?"":"rotate-180"}`} aria-hidden="true"/></span>
      {shut&&<span id={`${key}-description`} data-timeline-summary className="col-span-full -mt-1 block min-w-0 truncate pe-3 pb-2.5 text-xs font-normal leading-5 text-fg-secondary max-sm:order-5 sm:text-sm">{e.description}</span>}</button></Title>
     {canAdd&&<button type="button" aria-haspopup="dialog" aria-label={`Add ${e.title} to project`} title="Add to project" onClick={()=>{setAdded(null);setAdding(e);}} className={`${actionButtonClass("quiet",true)} !absolute end-11 top-0`}><Plus className="size-5" aria-hidden="true"/></button>}</div>
    {added?.event===e.id&&<StatusLine className="px-3 pb-2">Added to <bdi>{added.title}</bdi>. <Link className="text-md-primary underline" href={`/projects/${encodeURIComponent(added.slug)}/timelines`}>Open timelines</Link></StatusLine>}
    {!shut&&<div id={`${key}-detail`} aria-busy={!full&&more!=="failed"||undefined} className="grid min-w-0 gap-1 px-3 pb-2">{e.around&&<p data-timeline-period className="text-sm text-fg-secondary">{eventPeriod(e,calendar)}</p>}{e.placeName&&<p className="text-sm text-fg-secondary wrap-anywhere">{e.placeName}</p>}<p id={`${key}-description`} className="text-sm wrap-anywhere">{e.description}</p>{full?full.detail&&<p data-timeline-long-description className="text-sm wrap-anywhere">{full.detail}</p>:more?<div className="flex flex-wrap items-center gap-x-2"><StatusLine error>The rest of this event could not be loaded.</StatusLine><RetryButton onRetry={()=>loadDetail(e.id)} busy={more==="retrying"}/></div>:<div role="status" aria-label="Loading event" className="grid gap-1"><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-2/3"/></div>}{e.differs?.map(id=>{const other=byId.get(id);return other&&<button key={id} type="button" className={`${link} justify-self-start text-start`} onClick={()=>goTo(id)}>Another date: {eventDate(other,calendar)}<ArrowRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden="true"/></button>;})}
     <div className="flex flex-wrap items-center gap-1">
     {e.place&&(mapped.has(e.place)?<button className={link} type="button" onClick={()=>openMap(e.place!)}><MapPin className="size-4" aria-hidden="true"/>Find on map</button>:<Link href={entityHref(e.place)} className={link}>Place references <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>)}
     {!full?!more&&<Skeleton className="size-11 !rounded-full"/>:(full.sources.length>0||full.refs.length>0)&&<button type="button" aria-haspopup="dialog" aria-label={`Sources for ${e.title}`} title="Sources" onClick={()=>setSourcesOf({...e,...full})} className={actionButtonClass("quiet",true)}><SourcesIcon className="size-5" aria-hidden="true"/></button>}</div></div>}
   </article>
  </li>;
 };
 return <section ref={top} className="grid min-w-0 max-w-5xl scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)] gap-3" aria-label="Biblical timeline" aria-busy={looking||undefined}>
  <div data-timeline-bar className="sticky top-[var(--site-header-height,5rem)] z-20 flex min-w-0 items-center gap-1 bg-canvas py-2"><form role="search" aria-label="Timeline" className="min-w-0 flex-1" onSubmit={e=>{e.preventDefault();search();}}><SearchField label="Find an event or year" pending={looking} value={draft} onChange={e=>{setDraft(e.target.value);if(!e.target.value){stopSearch();setQuery("");setTarget("");setPage(0);}}}/></form>
   <button ref={filterButton} type="button" aria-haspopup="dialog" aria-label={filterLabel} title="Filter timeline" onClick={()=>setOpen(true)} className={actionButtonClass("quiet",true)}><FilterIcon aria-hidden="true" className="size-5"/>{used>0&&<span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">{used}</span>}</button></div>
  {pills.length>0&&<ul aria-label="Filters on" className="flex min-w-0 flex-wrap gap-x-1">{pills.map(({label,next})=><li key={label} className="min-w-0"><button type="button" aria-label={`Remove filter: ${label}`} onClick={()=>drop(next)} className={`${segmentClass} max-w-full text-start before:bg-fg-primary/5`}><span className="min-w-0 truncate">{label}</span><X aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0"/></button></li>)}</ul>}
  {open&&<FilterSheet view={view} traditions={traditions} regions={regions} types={types} count={shown.length} change={change} onClose={()=>setOpen(false)}/>}
  {adding&&<AddToTimeline event={adding} onClose={()=>setAdding(null)} onAdded={project=>{setAdded({...project,event:adding.id});setAdding(null);}}/>}
  {sourcesOf&&<ModalDialog title="Sources" description={sourcesOf.title} sheet closeLabel="Close" onClose={()=>setSourcesOf(null)}>{calendar==="hebrew"&&sourcesOf.startYear!==null&&sourcesOf.hebrewYear===undefined&&<p className="pb-2 text-xs text-fg-secondary">Hebrew date converted from {eventDate(sourcesOf,"common")}.</p>}{sourcesOf.sources.length>0&&<ul className="pb-2">{sourcesOf.sources.map(source=><li key={source.url}><a className={link} href={source.url} target="_blank" rel="noreferrer">{source.label} <ExternalLink className="size-3 shrink-0" aria-hidden="true"/></a>{source.license&&<p className="pb-1 text-xs text-fg-secondary wrap-anywhere">{source.license}</p>}</li>)}</ul>}{sourcesOf.refs.length>0&&<div className="pb-2"><h3 className="text-sm font-medium">Scripture</h3><References refs={sourcesOf.refs}/></div>}</ModalDialog>}
  {failed&&<StatusNotice tone="error" retry={()=>search(failed)}>The search could not be done.</StatusNotice>}
  <p role="status" className="text-sm text-fg-secondary">{year?picked?`Closest to ${year.label}: ${picked.title}, ${eventDate(picked,calendar)}`:"No dated events here.":`${shown.length} ${shown.length===1?"event":"events"}`}</p>
  {!shown.length?<p className="rounded-2xl bg-md-surface-container p-4 text-sm">{used?"No events match these filters.":"No events match. Try a person, a place or a year."}</p>:<>
   {before.length>0&&<section className="grid min-w-0 gap-2" aria-labelledby="before-creation"><h2 id="before-creation" className="font-medium">Before creation</h2><ul data-timeline-track className={track}>{before.map(eventCard)}</ul></section>}
   {dated.length>0&&<>{pageControls("top")}<ol data-timeline-track aria-label="Events by date" className={track} start={pageWindow.start+1}>{pageWindow.items.map(eventCard)}</ol>{pageControls("bottom")}</>}
   {undated.length>0&&<section className="grid min-w-0 gap-2" aria-labelledby="undated-events"><h2 id="undated-events" className="font-medium">Date unknown</h2><ul data-timeline-track className={track}>{undated.map(eventCard)}</ul></section>}
  </>}
 </section>;
}
