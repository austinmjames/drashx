import { Globe2,LockKeyhole } from "lucide-react";
import { accountButtonClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { setProjectPublication } from "@/app/actions/projects";
import { siteUrl } from "@/lib/site-url";
import { canPublishProjectIdentity,publicProjectPath,type ProjectPublicationState } from "@/lib/public-project-publication";
import { PublicProjectShare } from "./public-project-share";
import { ProjectBadge } from "@/app/components/project-badge";
export function ProjectPublication({slug,value}:{slug:string;value:ProjectPublicationState}){
 if(!value.enabled&&!value.published)return null;
 const visible=value.published&&value.enabled;
 const valid=canPublishProjectIdentity(value.currentTitle,value.currentAbout);
 const url=visible&&value.publicId?publicProjectPath(value.publicId):null;
 const changed=value.published&&(value.publishedTitle!==value.currentTitle||value.publishedAbout!==value.currentAbout||JSON.stringify(value.publishedBadge)!==JSON.stringify(value.currentBadge));
 return <section className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4" aria-labelledby="project-visibility-title">
  <h2 id="project-visibility-title" className="flex items-center gap-2 text-sm font-semibold">{visible? <Globe2 className="size-4" aria-hidden="true"/>:<LockKeyhole className="size-4" aria-hidden="true"/>} Project visibility: {visible?"Public":"Hidden"}</h2>
  <p className="text-sm text-fg-secondary">The approved project title, About and icon appear on the public page. Private writing, invites, collaborators and editing permissions stay private.</p>
  {url&&value.enabled&&<PublicProjectShare url={siteUrl()+url} title={value.publishedTitle??value.currentTitle}/>}
  {value.published&&!value.enabled&&<p className="text-xs text-fg-secondary">Public pages are temporarily unavailable. You can still withdraw your publication.</p>}
  {value.published&&<form action={setProjectPublication}><input type="hidden" name="slug" value={slug}/><input type="hidden" name="mode" value="hide"/><input type="hidden" name="revision" value={value.revision}/><PendingSubmitButton pendingLabel="Hiding project…" className={accountSecondaryButtonClass}>Make hidden</PendingSubmitButton></form>}
  {value.enabled&&(!value.published||changed)&&<form action={setProjectPublication} className="grid min-w-0 gap-2">
    <input type="hidden" name="slug" value={slug}/><input type="hidden" name="mode" value="publish"/><input type="hidden" name="revision" value={value.revision}/><input type="hidden" name="title" value={value.currentTitle}/><input type="hidden" name="about" value={value.currentAbout}/><input type="hidden" name="badge" value={JSON.stringify(value.currentBadge)}/>
    <p className="text-xs font-medium text-fg-secondary">{changed?"Review updated public details":"Public page preview"}</p>
    <div className="flex min-w-0 gap-2 rounded-xl bg-surface p-3"><ProjectBadge slug={value.currentTitle} badge={value.currentBadge}/><div className="min-w-0"><p className="font-medium wrap-anywhere">{value.currentTitle}</p><p className="whitespace-pre-wrap text-sm wrap-anywhere">{value.currentAbout}</p></div></div>
    <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" name="publicationConsent" value="yes" required className="mt-1 size-4 shrink-0"/>I approve making these reviewed details public. Search engines and social platforms may retain copies after I hide the page.</label>
    {!valid&&<p role="status" className="text-sm text-status-error">Use a title of up to 200 characters and About of up to 2,000 characters before publishing.</p>}
    <PendingSubmitButton disabled={!valid} pendingLabel="Publishing reviewed details…" className={accountButtonClass+" justify-self-start"}>{changed?"Update public page":"Make public"}</PendingSubmitButton>
  </form>}
 </section>;
}
