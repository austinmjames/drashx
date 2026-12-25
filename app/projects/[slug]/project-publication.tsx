import { StatusLine } from "@/app/components/status-line";
import {ProjectPublicScopePicker} from "@/app/components/project-public-scope";
import type {ScopeCatalog} from "@/lib/project-public-scope";
import { Globe, LockKeyhole, ChevronDown } from "lucide-react";
import { accountButtonClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { setProjectPublication,setProjectPublicIcon } from "@/app/actions/projects";
import { siteUrl } from "@/lib/site-url";
import { canPublishProjectIdentity,publicProjectPath,publicProjectDate,publicProjectIconNeedsReview,type ProjectPublicationState } from "@/lib/public-project-publication";
import { PublicProjectShare } from "./public-project-share";
import { infoPillClass } from "@/app/components/neutral-pill";
import { ProjectBadge } from "@/app/components/project-badge";
export function ProjectPublication({slug,value,scope}:{slug:string;value:ProjectPublicationState;scope?:ScopeCatalog|null}){
 if(!value.enabled&&!value.published)return null;
 const visible=value.published&&value.enabled,ready=value.enabled&&value.detailsReady;
 const valid=canPublishProjectIdentity(value.currentTitle,value.currentAbout);
 const url=visible&&value.publicId?publicProjectPath(value.publicId):null;
 const liveIdentity=visible&&value.identityAutoSync===true;
 const iconChanged=!liveIdentity&&publicProjectIconNeedsReview(value);
 const detailsChanged=value.published&&(value.publishedTitle!==value.currentTitle||value.publishedAbout!==value.currentAbout||value.publishedStartDate!==value.currentStartDate||value.publishedCollaboratorCount!==value.currentCollaboratorCount||value.publishedProgress!==null&&JSON.stringify(value.publishedProgress)!==JSON.stringify(value.currentProgress));
 const changed=detailsChanged||iconChanged;
 return <section id="project-publication" className="min-w-0 scroll-mt-24 rounded-2xl bg-md-surface-container" aria-labelledby="project-visibility-title">
  <details className="group" open={visible&&iconChanged||undefined}>
  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden"><h2 id="project-visibility-title" aria-label={"Project visibility: "+(visible?"Public":"Private")} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">{visible? <Globe className="size-4" aria-hidden="true"/>:<LockKeyhole className="size-4" aria-hidden="true"/>} Visibility <span className={infoPillClass+" ms-auto"}>{visible?"Public":"Private"}</span></h2><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-secondary group-open:rotate-180"/></summary>
  <div className="grid min-w-0 gap-3 px-4 pb-4">
  <p className="text-sm text-fg-secondary">{liveIdentity?"New saved changes to the project name, About and icon appear on its public page. Member identities, invitations and private writing remain private.":"A public page shows the approved project name, About, icon, start date and collaborator count. Member identities, invitations and private writing remain private."}</p>
  {url&&value.enabled&&<PublicProjectShare url={siteUrl()+url} title={value.publishedTitle??value.currentTitle}/>}
  {value.published&&!value.enabled&&<p className="text-xs text-fg-secondary">Public pages are temporarily unavailable. You can still withdraw your publication.</p>}
  {value.published&&<form action={setProjectPublication}><input type="hidden" name="slug" value={slug}/><input type="hidden" name="mode" value="hide"/><input type="hidden" name="revision" value={value.revision}/><PendingSubmitButton pendingLabel="Making project private…" className={accountSecondaryButtonClass}>Make private</PendingSubmitButton></form>}
  {visible&&iconChanged&&value.iconRefreshReady&&<form action={setProjectPublicIcon} data-public-icon-review className="grid min-w-0 gap-2 rounded-xl bg-surface p-3">
   <input type="hidden" name="slug" value={slug}/><input type="hidden" name="revision" value={value.revision}/>
   <input type="hidden" name="previousBadge" value={JSON.stringify(value.publishedBadge)}/><input type="hidden" name="badge" value={JSON.stringify(value.currentBadge)}/>
   <h3 className="text-sm font-medium">Update public icon</h3>
   <div className="grid min-w-0 grid-cols-2 gap-2">
    <div className="grid min-w-0 justify-items-start gap-1"><ProjectBadge slug={value.publishedTitle??value.currentTitle} badge={value.publishedBadge}/><span className="text-xs text-fg-secondary">Currently public</span></div>
    <div className="grid min-w-0 justify-items-start gap-1"><ProjectBadge slug={value.publishedTitle??value.currentTitle} badge={value.currentBadge}/><span className="text-xs text-fg-secondary">New public icon</span></div>
   </div>
   <p className="text-xs text-fg-secondary">Only the icon changes. Your other approved public details stay the same.</p>
   <PendingSubmitButton name="iconConsent" value="yes" pendingLabel="Updating public icon…" className={accountButtonClass+" justify-self-start"}>Publish icon only</PendingSubmitButton>
  </form>}
  {ready&&<>{changed&&!liveIdentity&&<h3 className="text-sm font-medium">Review updated details</h3>}
   <form action={setProjectPublication} className="grid min-w-0 gap-2">
    <input type="hidden" name="slug" value={slug}/><input type="hidden" name="mode" value={liveIdentity?"options":"publish"}/><input type="hidden" name="revision" value={value.revision}/>
    {!liveIdentity&&<><input type="hidden" name="title" value={value.currentTitle}/><input type="hidden" name="about" value={value.currentAbout}/><input type="hidden" name="badge" value={JSON.stringify(value.currentBadge)}/>
    <input type="hidden" name="startDate" value={value.currentStartDate??""}/><input type="hidden" name="collaboratorCount" value={value.currentCollaboratorCount??""}/></>}<input type="hidden" name="progress" value={JSON.stringify(value.currentProgress)}/>
    {visible&&iconChanged&&!value.iconRefreshReady&&<div data-public-icon-review className="grid min-w-0 grid-cols-2 gap-2 rounded-xl bg-surface p-3">
     <div className="grid min-w-0 justify-items-start gap-1"><ProjectBadge slug={value.publishedTitle??value.currentTitle} badge={value.publishedBadge}/><span className="text-xs text-fg-secondary">Currently public</span></div>
     <div className="grid min-w-0 justify-items-start gap-1"><ProjectBadge slug={value.currentTitle} badge={value.currentBadge}/><span className="text-xs text-fg-secondary">New project icon</span></div>
     <p className="col-span-2 text-xs text-fg-secondary">Update the public page below to publish the new icon with the reviewed details.</p>
    </div>}
    {!liveIdentity&&<div className="grid min-w-0 gap-2 rounded-xl bg-surface p-3">
     <div className="flex min-w-0 gap-2"><ProjectBadge slug={value.currentTitle} badge={value.currentBadge}/><div className="min-w-0"><p className="font-medium wrap-anywhere">{value.currentTitle}</p><p className="whitespace-pre-wrap text-sm wrap-anywhere">{value.currentAbout}</p></div></div>
     {value.currentStartDate&&<p className="text-xs text-fg-secondary">Started {publicProjectDate(value.currentStartDate)} · {value.currentCollaboratorCount} {value.currentCollaboratorCount===1?"collaborator":"collaborators"}</p>}
    </div>}
    <fieldset className="grid gap-1"><legend className="text-sm font-medium">Optional public details</legend>
     <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" name="showProgress" value="yes" defaultChecked={value.publishedProgress!==null} className="mt-1 size-4 shrink-0"/><span>Show project progress{value.currentProgress&&<span className="block text-xs text-fg-secondary">{value.currentProgress.verses} verses · {value.currentProgress.commentary} commentary · {value.currentProgress.articles} articles</span>}</span></label>
     <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" name="showPublicWorks" value="yes" defaultChecked={value.showPublicWorks} className="mt-1 size-4 shrink-0"/>Show separately approved public commentary and articles</label>
    </fieldset>
    {scope&&<ProjectPublicScopePicker key={value.revision} state={scope}/>}
    <p className="text-xs text-fg-secondary">{liveIdentity?"Saving these settings updates only the selected public progress, scope and approved work visibility.":"Submitting the reviewed details makes them public. Search engines and social platforms may retain copies after you make the page private."}</p>
    {!liveIdentity&&!valid&&<StatusLine error>Use a title of up to 200 characters and About of up to 2,000 characters before publishing.</StatusLine>}
    <PendingSubmitButton name="publicationConsent" value="yes" disabled={!liveIdentity&&!valid} pendingLabel={liveIdentity?"Saving public settings…":"Publishing reviewed details…"} className={accountButtonClass+" justify-self-start"}>{liveIdentity?"Save public settings":value.published?"Update public page":"Make public"}</PendingSubmitButton>
   </form>
  </>}
  </div>
  </details>
 </section>;
}
