"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {ArrowRight,ChevronRight,ExternalLink,MapPin} from "lucide-react";
import {infoPillClass} from "@/app/components/neutral-pill";
import {SearchField} from "@/app/components/search-field";
import {actionButtonClass} from "@/app/components/action-button";
import {ModalDialog} from "@/app/components/modal-dialog";
import {semanticIcons} from "@/app/components/semantic-icons";
import {Switch} from "@/app/components/switch";
import {segmentClass,segmentTrackClass} from "@/app/components/segment-class";
import {SelectMenu} from "@/app/components/select-menu";
import {entityHref} from "@/lib/research-entities";
import type {MapPlace} from "@/lib/research-maps";
import {eventDate,everyEvent,filtersOn,findEvents,nearestEvent,parseYear,timelineTimes,type Calendar,type TimelineEvent,type TimelineFilters} from "@/lib/timeline-search";

type ScriptureRef={id:string;href:string;label:string};
export type ResearchEvent=TimelineEvent&{refs:ScriptureRef[];/** Catalog place, when it has one. */place:string|null};
export type Narrative={title:string;description:string;refs:ScriptureRef[]};
const link="inline-flex min-h-11 items-center gap-2 text-sm text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring";
const seg=`${segmentClass} shrink-0 px-2`,track="grid gap-2 border-s-2 border-md-primary ps-3 sm:ps-5";
function References({refs}:{refs:ScriptureRef[]}){return refs.length>0&&<div className="flex flex-wrap gap-x-3">{refs.map(r=><Link prefetch={false} key={r.id} href={r.href} className={link}>{r.label}</Link>)}</div>;}

/** What to show and how years read. Kept by the page, so a look at the map does not undo it. */
export type TimelineView=TimelineFilters&{calendar:Calendar};
const {filter:FilterIcon}=semanticIcons;
function FilterSheet({view,traditions,change,onClose}:{view:TimelineView;traditions:string[];change:(next:Partial<TimelineView>)=>void;onClose:()=>void}){
 const pick=(label:string,value:string,options:{value:string;label:string}[],set:(value:string)=>void)=><div className="grid gap-1"><span aria-hidden="true" className="text-sm font-medium">{label}</span><SelectMenu label={label} fullWidth value={value} options={options} onChange={set}/></div>;
 return <ModalDialog title="Filter" sheet closeLabel="Close" onClose={onClose}><div className="grid gap-3 pb-2">
  {pick("Religion",view.tradition,[{value:"",label:"All religions"},...traditions.map(value=>({value,label:value}))],tradition=>change({tradition}))}
  {pick("Time",view.time,[{value:"",label:"Any time"},...timelineTimes.map(({value,label})=>({value,label}))],time=>change({time}))}
  {pick("Calendar",view.calendar,[{value:"common",label:"BCE / CE"},{value:"hebrew",label:"Hebrew years"}],calendar=>change({calendar:calendar as Calendar}))}
  <Switch label="Matters of belief" checked={view.beliefs} onChange={beliefs=>change({beliefs})}/>
  {filtersOn(view)>0&&<button type="button" onClick={()=>change(everyEvent)} className={`${actionButtonClass("quiet")} -ms-2 justify-self-start`}>Clear filters</button>}
 </div></ModalDialog>;
}

export function Timeline({events,narratives,places,openMap,view,setView}:{view:TimelineView;setView:(view:TimelineView)=>void;events:ResearchEvent[];narratives:Narrative[];places:MapPlace[];openMap:(p:string)=>void}){
 const [mode,setMode]=useState<"historical"|"narrative">("historical"),[draft,setDraft]=useState(""),[query,setQuery]=useState(""),[open,setOpen]=useState(false),[jump,setJump]=useState({id:"",count:0}),[target,setTarget]=useState(""),card=useRef<HTMLLIElement>(null),top=useRef<HTMLElement>(null);
 const {calendar,tradition}=view,used=filtersOn(view),filterLabel=used?`Filter timeline, ${used} on`:"Filter timeline",toStart=()=>{if(top.current&&top.current.getBoundingClientRect().top<0)top.current.scrollIntoView({block:"start"});},change=(next:Partial<TimelineView>)=>{setView({...view,...next});toStart();};
 const traditions=[...new Set(events.flatMap(e=>e.tradition??[]))],year=parseYear(query,calendar),shown=findEvents(events,year?"":query,view),dated=shown.filter(e=>!e.beforeCreation),before=shown.filter(e=>e.beforeCreation),picked=year?nearestEvent(dated,year):target?dated.find(e=>e.id===target)??null:null;
 useEffect(()=>{if(!jump.count||!card.current)return;card.current.focus({preventScroll:true});card.current.scrollIntoView({block:"center"});},[jump]);
 // A year moves to its closest event and keeps the whole line in view; words narrow it.
 function search(){const next=draft.trim();setQuery(next);setTarget("");if(parseYear(next,calendar))setJump(old=>({id:next,count:old.count+1}));else toStart();}
 function goTo(id:string){setDraft("");setQuery("");if(!findEvents(events,"",view).some(e=>e.id===id))change(everyEvent);setTarget(id);setJump(old=>({id,count:old.count+1}));}
 const eventCard=(e:ResearchEvent)=>{const here=e===picked;return <li key={e.id} id={e.id.replace(":","-")} ref={here?card:undefined} tabIndex={here?-1:undefined} aria-current={here||undefined} className={`scroll-mt-28 relative grid gap-1 rounded-2xl p-3 before:absolute before:-start-[1.22rem] before:top-5 before:size-3 before:rounded-full before:border-2 before:border-md-primary before:bg-surface focus-visible:outline-2 focus-visible:outline-focus-ring sm:before:-start-[1.72rem] ${here?"bg-md-surface-high before:bg-md-primary":"bg-md-surface-container"}`}>
   <div className="flex flex-wrap items-center gap-2">{!e.beforeCreation&&<p className="font-medium text-fg-primary">{eventDate(e,calendar)}</p>}{e.traditional&&<span className={infoPillClass}>Traditional date</span>}{e.tradition&&<span className={infoPillClass}>{e.theology?`${e.tradition} theology`:e.tradition}</span>}</div>{e.beforeCreation?<h3 className="text-lg font-semibold">{e.title}</h3>:<h2 className="text-lg font-semibold">{e.title}</h2>}{e.placeName&&<p className="text-sm text-fg-secondary">{e.placeName}</p>}<p className="text-sm">{e.description}</p><References refs={e.refs}/>{e.differs?.map(id=>{const other=events.find(x=>x.id===id);return other&&<button key={id} type="button" className={`${link} justify-self-start text-start`} onClick={()=>goTo(id)}>Another date: {eventDate(other,calendar)}<ArrowRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden="true"/></button>;})}
   <div className="flex flex-wrap gap-x-4">{e.sources.map(source=><a key={source.url} className={link} href={source.url} target="_blank" rel="noreferrer">{source.label} <ExternalLink className="size-3 shrink-0" aria-hidden="true"/></a>)}{e.place&&(places.some(p=>p.id===e.place&&p.locations.length)?<button className={link} type="button" onClick={()=>openMap(e.place!)}><MapPin className="size-4" aria-hidden="true"/>Find on map</button>:<Link href={entityHref(e.place)} className={link}>Place references <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>)}</div></li>;};
 return <section ref={top} className="grid max-w-5xl scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)] gap-3" aria-label="Biblical timeline"><div className={`${segmentTrackClass} grid grid-cols-2`} role="group" aria-label="Timeline type"><button type="button" className={seg} aria-pressed={mode==="historical"} onClick={()=>setMode("historical")}>By date</button><button type="button" className={seg} aria-pressed={mode==="narrative"} onClick={()=>setMode("narrative")}>Scripture sequence</button></div>
 {mode==="historical"?<>
  <div data-timeline-bar className="sticky top-[var(--site-header-height,5rem)] z-10 -mx-1 flex min-w-0 items-center gap-1 bg-canvas px-1 py-2"><form role="search" aria-label="Timeline" className="min-w-0 flex-1" onSubmit={e=>{e.preventDefault();search();}}><SearchField label="Find an event or year" value={draft} onChange={e=>{setDraft(e.target.value);if(!e.target.value){setQuery("");setTarget("");}}}/></form>
   <button type="button" aria-haspopup="dialog" aria-label={filterLabel} title="Filter timeline" onClick={()=>setOpen(true)} className={actionButtonClass("quiet",true)}><FilterIcon aria-hidden="true" className="size-5"/>{used>0&&<span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">{used}</span>}</button></div>
  {open&&<FilterSheet view={view} traditions={traditions} change={change} onClose={()=>setOpen(false)}/>}
  <p role="status" className="text-sm text-fg-secondary">{year?picked?`Closest to ${year.label}: ${picked.title}, ${eventDate(picked,calendar)}`:"No dated events here.":query||used?`${tradition?`${tradition} · `:""}${shown.length} ${shown.length===1?"event":"events"}`:"Selected dates, not a full chronology."}{calendar==="hebrew"&&dated.some(e=>e.hebrewYear===undefined)&&" Some Hebrew years are converted from common dates; traditional dating can differ."}</p>
  {!shown.length?<p className="rounded-2xl bg-md-surface-container p-4 text-sm">{used?"No events match these filters.":"No events match. Try a person, a place or a year."}</p>:<>{before.length>0&&<section className="grid gap-2" aria-labelledby="before-creation"><h2 id="before-creation" className="flex items-center gap-2 font-medium"><span aria-hidden="true" className="text-2xl leading-none">∞</span>Before creation</h2><ul className={track}>{before.map(eventCard)}</ul></section>}
  {dated.length>0&&<ol className={track}>{dated.map(eventCard)}</ol>}</>}</>
 :<><p className="text-sm text-fg-secondary">Story order, without dates.</p><ol className={track}>{narratives.map(e=><li key={e.title} className="grid gap-1 rounded-2xl bg-md-surface-container p-3"><h2 className="text-lg font-semibold">{e.title}</h2><p className="text-sm">{e.description}</p><References refs={e.refs}/></li>)}</ol></>}
 </section>;
}
