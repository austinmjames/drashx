import type {ProjectSelection} from "./mcp-project-selection";
import {MCP_SCOPES,safeMcpCallbackOrigin} from "./mcp-oauth-contract";
import {actionButtonClass} from "../app/components/action-button";

const positive=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>0;
const safeText=(value:unknown,max:number):value is string=>typeof value==="string"&&!!value.trim()&&[...value].length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
function validPage(page:ProjectSelection):boolean{
 if(!page||page.kind!=="selection"||!safeText(page.clientLabel,80)||(page.clientHostname!==undefined&&!safeMcpCallbackOrigin("https://"+page.clientHostname))||typeof page.token!=="string"||page.token.length>16384||
  !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(page.token)||!Array.isArray(page.scopes)||!page.scopes.some(s=>s!=="scripture:read")||
  new Set(page.scopes).size!==page.scopes.length||page.scopes.some(s=>!(MCP_SCOPES as readonly string[]).includes(s))||
  !Array.isArray(page.items)||page.items.length>24||(page.after!==null&&!positive(page.after)))return false;
 let previous=page.after??0;
 for(const item of page.items){if(!item||!positive(item.id)||item.id<=previous||!safeText(item.title,200))return false;previous=item.id;}
 return page.nextId===null||(page.items.length===24&&page.nextId===previous);
}
/** Server-rendered, unmounted first step. All forms submit to the exact
 * same-origin selection boundary. Cancel never submits a selected ID.
 * A required radio has no checked default; review is a separate step. */
export function McpProjectSelectionCard({page}:{page:ProjectSelection}){
 if(!validPage(page))return <section aria-labelledby="mcp-selection-unavailable" className="mx-auto w-full max-w-lg rounded-2xl border border-border-subtle bg-md-surface-container p-5"><h1 id="mcp-selection-unavailable" className="text-xl font-semibold">Connection unavailable</h1><p className="mt-2 text-fg-secondary">Return to the requesting app and start again.</p></section>;
 return <section aria-labelledby="mcp-selection-title" className="mx-auto grid w-full max-w-lg min-w-0 gap-5 rounded-2xl border border-border-subtle bg-md-surface-container p-5 sm:p-6">
  <header className="grid gap-2">
   <p className="text-sm font-medium text-fg-secondary">Connect an app to DrashX</p>
   <h1 id="mcp-selection-title" className="text-xl font-semibold">Choose a private project</h1>
   {page.clientHostname?<p className="break-words text-sm text-fg-secondary"><bdi>{page.clientHostname}</bdi></p>:null}
   <p className="text-fg-secondary"><bdi>{page.clientLabel}</bdi> is requesting permission to create {page.scopes.includes("draft:commentary")&&page.scopes.includes("draft:translation")?"commentary and translation":page.scopes.includes("draft:commentary")?"commentary":"translation"} drafts. Choose one eligible project, then review access.</p>
  </header>
  {page.items.length?<form action="/oauth/select-project" method="post" className="grid gap-4">
   <input type="hidden" name="selection" value={page.token}/>
   <fieldset className="min-w-0 grid gap-2">
    <legend className="mb-2 font-semibold">Available projects</legend>
    {page.items.map(item=><label key={item.id} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-border-subtle p-3 min-h-11">
     <input type="radio" name="project" value={item.id} required className="size-4 shrink-0"/>
     <span className="min-w-0 break-words"><bdi>{item.title}</bdi></span>
    </label>)}
   </fieldset>
   <button type="submit" name="decision" value="continue" className={actionButtonClass("primary",false,true)}>Review access</button>
  </form>:<p className="text-sm leading-6 text-fg-secondary">No eligible private projects on this page. You need permission to write the requested draft type in a private project.</p>}
  <div className="flex flex-wrap items-center gap-2">
   <form action="/oauth/select-project" method="post">
    <input type="hidden" name="selection" value={page.token}/>
    <button type="submit" name="decision" value="cancel" className={actionButtonClass("outlined",false,true)}>Cancel</button>
   </form>
   {page.after!==null?<form action="/oauth/select-project" method="post"><input type="hidden" name="selection" value={page.token}/><button type="submit" name="decision" value="first" className={actionButtonClass("outlined",false,true)}>First page</button></form>:null}
   {page.nextId!==null?<form action="/oauth/select-project" method="post"><input type="hidden" name="selection" value={page.token}/><input type="hidden" name="after" value={page.nextId}/><button type="submit" name="decision" value="more" className={actionButtonClass("outlined",false,true)}>More projects</button></form>:null}
  </div>
 </section>;
}
