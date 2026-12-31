import type { ConsentReview } from "./mcp-consent-handler";
import { MCP_SCOPES,safeMcpCallbackOrigin } from "./mcp-oauth-contract";
import { actionButtonClass } from "../app/components/action-button";

/** Unmounted server-rendered final consent review. The route must construct
 * review from prepareMcpConsentReview and obtain the project title via the
 * current user's authorized project lookup. Project selection, session
 * verification/receipt issuance, CSP and response headers precede this card.
 * Do not render external client assets, generic redirect URLs or raw state. */
type ProjectLabel={id:number;title:string};
type Props={review:ConsentReview;project:ProjectLabel|null};
const descriptions={
 "scripture:read":"Read available original-language Scripture and search the public library.",
 "draft:commentary":"Create unverified commentary drafts in this private project.",
 "draft:translation":"Create unverified translation drafts in this private project.",
} as const;
function validText(value:unknown,max:number):value is string{
 return typeof value==="string"&&value.trim().length>0&&[...value].length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
}
function validReview(review:ConsentReview,project:ProjectLabel|null):boolean{
 if(!review||!validText(review.clientLabel,80)||(review.clientHostname!==undefined&&!safeMcpCallbackOrigin("https://"+review.clientHostname))||typeof review.token!=="string"||review.token.length>16384||
  !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(review.token)||!Array.isArray(review.scopes)||
  review.scopes.length<1||new Set(review.scopes).size!==review.scopes.length||
  review.scopes.some(s=>!(MCP_SCOPES as readonly string[]).includes(s)))return false;
 const draft=review.scopes.some(s=>s!=="scripture:read");
 return draft?!!project&&Number.isSafeInteger(project.id)&&project.id>0&&project.id===review.projectId&&validText(project.title,200):
  project===null&&review.projectId===null;
}
export function McpConsentReviewCard({review,project}:Props){
 if(!validReview(review,project))return <section aria-labelledby="mcp-consent-unavailable" className="mx-auto w-full max-w-lg rounded-2xl border border-border-subtle bg-md-surface-container p-5">
  <h1 id="mcp-consent-unavailable" className="text-xl font-semibold">Connection unavailable</h1>
  <p className="mt-2 text-fg-secondary">Return to the requesting app and start the connection again.</p>
 </section>;
 return <section aria-labelledby="mcp-consent-title" className="mx-auto grid w-full max-w-lg min-w-0 gap-5 rounded-2xl border border-border-subtle bg-md-surface-container p-5 sm:p-6">
  <header className="grid gap-2">
   <p className="text-sm font-medium text-fg-secondary">Connect an app to DrashX</p>
   <h1 id="mcp-consent-title" className="break-words text-xl font-semibold"><bdi>{review.clientLabel}</bdi></h1>
   {review.clientHostname?<p className="break-words text-sm text-fg-secondary"><bdi>{review.clientHostname}</bdi></p>:null}
   <p className="text-fg-secondary">Review what this app can do before allowing access.</p>
  </header>
  {project?<div className="min-w-0 rounded-xl border border-border-subtle p-3">
   <p className="text-xs font-medium text-fg-secondary">Private project</p>
   <p className="break-words font-semibold"><bdi>{project.title}</bdi></p>
  </div>:<p className="text-sm font-medium text-fg-secondary">Public reading and search only. No project access.</p>}
  <div className="grid gap-2">
   <h2 className="font-semibold">Requested access</h2>
   <ul aria-label="Requested permissions" className="grid list-disc gap-2 pl-5 text-sm leading-6">{review.scopes.map(scope=><li key={scope}>{descriptions[scope]}</li>)}</ul>
  </div>
  <div className="grid gap-1 rounded-xl bg-md-surface p-3 text-sm leading-6">
   <h2 className="font-semibold">You stay in control</h2>
   <p className="text-fg-secondary">This app cannot read your private manuscript, overwrite your writing, or publish anything. You can review any created drafts and revoke the connection later.</p>
   <p className="text-fg-secondary">Access lasts up to 30 days unless you revoke it sooner.</p>
  </div>
  <form action="/oauth/consent" method="post" className="grid grid-cols-2 gap-2">
   <input type="hidden" name="intent" value={review.token}/>
   <button type="submit" name="decision" value="deny" className={actionButtonClass("outlined",false,true)}>Cancel</button>
   <button type="submit" name="decision" value="approve" className={actionButtonClass("primary",false,true)}>Allow access</button>
  </form>
 </section>;
}
