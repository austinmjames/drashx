'use client';
import { actionButtonClass } from './action-button';
import {useId,useState} from 'react';
import {ChevronDown,Check,Plus} from 'lucide-react';
import {ExpandCollapse} from './expand-collapse';
import {computeScopeSnapshot,scopePercentLabel,selectScope,type ScopeCatalog,type ScopeNode,type ScopeSnapshot} from '@/lib/project-public-scope';
function ScopeProgress({covered,total}:{covered:number;total:number}){
 return <div className="grid min-w-0 gap-1"><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span>{scopePercentLabel(covered,total)} complete</span><span className="text-xs text-fg-secondary">{covered.toLocaleString()} / {total.toLocaleString()} verses</span></div><progress aria-label="Verse completion" className="h-1.5 w-full overflow-hidden rounded-full appearance-none border-0 bg-md-surface-high [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-md-surface-high [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-md-primary [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-md-primary forced-colors:border forced-colors:border-current" max={Math.max(total,1)} value={covered}/></div>;
}
export function PublishedProjectScope({summary}:{summary:ScopeSnapshot}){
 const [expanded,setExpanded]=useState(false);
 const breakdownId=useId();
 if(!summary.scope&&!summary.completion)return null;
 const hasItems=summary.items.length>0;
 return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Project scope and completion">
  <div className="flex min-w-0 items-center justify-between gap-2">
   <h2 className="text-base font-semibold">{summary.scope?'Project scope':'Project completion'}</h2>
   {hasItems&&<ExpandCollapse name="project scope breakdown" side="below" controls={breakdownId} expanded={expanded} onToggle={()=>setExpanded(v=>!v)}/>}
  </div>
  {summary.total?<ScopeProgress {...summary.total}/>:hasItems?<p className="text-sm text-fg-secondary">{summary.items.length} selected {summary.items.length===1?"text or collection":"texts and collections"}</p>:null}
  {summary.total&&!hasItems&&<p className="text-xs text-fg-secondary">Reviewed snapshot of unique verses with saved translation edits or commentary.</p>}
  {hasItems&&<div id={breakdownId} hidden={!expanded}>
   {summary.total&&<p className="pb-2 text-xs text-fg-secondary">Reviewed snapshot of unique verses with saved translation edits or commentary.</p>}
   {/* A long list scrolls here, so the title, the total and the collapse button stay in reach. At its end the page scrolls on. */}
   <div role="region" aria-label="Texts in this project" tabIndex={summary.items.length>2?0:undefined} data-scope-list className="dx-scroll max-h-[min(24rem,60dvh)] overflow-y-auto border-t border-border-subtle pe-2 focus-visible:outline-2 focus-visible:outline-focus-ring">
   <ul aria-label="Selected scope breakdown" className="divide-y divide-border-subtle">{summary.items.map((item,i)=><li className="grid gap-1 py-2" key={i}>
    <h3 dir="auto" className="text-sm font-medium wrap-anywhere">{item.title}</h3>
    {item.translation&&<p dir="auto" className="text-xs text-fg-secondary wrap-anywhere">Translation: {item.translation}</p>}
    {item.total!==null&&item.covered!==null&&<ScopeProgress total={item.total} covered={item.covered}/>}
   </li>)}</ul>
   </div>
  </div>}
 </section>;
}
export function ProjectPublicScopePicker({state}:{state:ScopeCatalog}){
 const [keys,setKeys]=useState(state.keys),[scope,setScope]=useState(state.snapshot?.scope??false),[completion,setCompletion]=useState(state.snapshot?.completion??false),[names,setNames]=useState(state.snapshot?.names??false);
 const snapshot=computeScopeSnapshot(state.catalog,keys,scope,completion,scope&&names),selected=state.catalog.filter(n=>keys.includes(n.key));
 const choose=(n:ScopeNode)=>setKeys(old=>selectScope(state.catalog,old,n.key));
 function node(n:ScopeNode,ancestorSelected=false){
  const picked=keys.includes(n.key),children=state.catalog.filter(x=>x.parent===n.key),disabled=ancestorSelected;
  const button=<button type="button" disabled={disabled} aria-pressed={picked||disabled} aria-label={(picked?'Remove ':'Select ')+n.title} onClick={()=>choose(n)} className={'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl px-2 text-start text-sm hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50 '+(picked||disabled?'bg-md-secondary-container text-md-on-secondary-container':'')}><span className="min-w-0 flex-1 wrap-anywhere">{n.title}</span><span className="text-xs tabular-nums text-fg-secondary">{n.total.toLocaleString()}</span>{picked||disabled?<Check size={16} aria-hidden="true"/>:<Plus size={16} aria-hidden="true"/>}</button>;
  return <li key={n.key} className="min-w-0">{children.length?<details className="group"><summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm list-none [&::-webkit-details-marker]:hidden"><ChevronDown size={16} className="shrink-0 -rotate-90 group-open:rotate-0" aria-hidden="true"/><span className="min-w-0 flex-1 wrap-anywhere">{n.title}</span>{picked&&<Check size={16} aria-hidden="true"/>}</summary><div className="pl-3">{button}{!picked&&!disabled&&<ul className="grid gap-1 pl-3">{children.map(c=>node(c,false))}</ul>}{picked&&<p className="px-2 py-1 text-xs text-fg-secondary">All books included.</p>}</div></details>:button}</li>;
 }
 return <fieldset className="grid min-w-0 gap-2 rounded-xl border border-border-subtle p-3"><legend className="text-sm font-medium">Public scope and completion</legend><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={scope} onChange={e=>{setScope(e.target.checked);if(!e.target.checked)setNames(false);}}/>Show selected collections and books</label><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={completion} onChange={e=>setCompletion(e.target.checked)}/>Show completion percentage</label>{scope&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={names} onChange={e=>setNames(e.target.checked)}/>Show approved translation names</label>}
  {(scope||completion)&&<><p className="text-xs text-fg-secondary">Progress counts verses with saved commentary or translation edits.</p><ul className="grid max-h-80 gap-1 overflow-y-auto overscroll-contain rounded-xl bg-surface p-2">{state.catalog.filter(n=>n.parent===null).map(n=>node(n))}</ul>{selected.length>0&&<div className="flex flex-wrap gap-2" aria-label="Selected texts">{selected.map(n=><button type="button" key={n.key} onClick={()=>choose(n)} className={actionButtonClass("tonal")} aria-label={'Remove selected '+n.title}>{n.title} ×</button>)}</div>}{snapshot?<PublishedProjectScope summary={snapshot}/>:<p role="status" className="text-sm text-status-error">Choose at least one non-overlapping collection or book before publishing.</p>}</>}
  <input type="hidden" name="scopeReview" value={JSON.stringify({keys:scope||completion?keys:[],scope,completion,names:scope&&names,snapshot})}/>
 </fieldset>;
}
