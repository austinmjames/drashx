import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {publicationContext} from "../../../publication/context";
import {changeLinkShare} from "../../actions";
import {canWithdrawLinkShare,decodeLinkShareState,linkSharePath} from "@/lib/link-share";
import {decodeWorkState,isWorkKind} from "@/lib/public-work-publication";
import {projectShareHashtags,publicAuthorName} from "@/lib/share-form-defaults";
import {ShareHashtagsField} from "@/app/components/share-hashtags-field";
import {siteUrl} from "@/lib/site-url";
import {WorkReading} from "@/app/components/public-work-reading";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {StatusNotice} from "@/app/components/status-notice";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {accountButtonClass,accountSecondaryButtonClass,accountControlClass} from "@/app/components/account-fields";
export const metadata={title:"Share individual work · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{slug:string;kind:string;sourceId:string}>;searchParams:Promise<{saved?:string;error?:string}>};
async function Content({params,searchParams}:Props){
 const {slug,kind,sourceId}=await params,id=Number(sourceId);if(!isWorkKind(kind)||!Number.isSafeInteger(id)||id<1)notFound();
 const {supabase,project,user}=await publicationContext(slug);
 const r=await supabase.rpc("my_link_share",{p_project:project.id,p_kind:kind,p_source:id}),state=r.error?null:decodeLinkShareState(r.data);
 if(!state||(!state.canOwner&&!state.canAuthor))notFound();
 const query=await searchParams,action=changeLinkShare.bind(null,slug,kind,id),withdrawable=canWithdrawLinkShare(state);
 const review=withdrawable?state.snapshot:null;
 // A copy that is already shared keeps its own name and hashtags. Only a new one starts with suggestions, which the author can remove.
 const writing=state.canAuthor&&state.enabled;
 const [name,hashtags]=review?[review.byline??"",[review.religionTag,review.projectTag].filter((tag):tag is string=>!!tag)]:!writing?["",[]]:await Promise.all([publicAuthorName(supabase,user.id),
  supabase.rpc("my_work_publication",{p_project:project.id,p_kind:kind,p_id:id}).then(result=>projectShareHashtags(supabase,project,!result.error&&decodeWorkState(result.data)?.projectVisible===true))]);
 return <main className={pageFrame()}>
 <PageHeader title={`Share ${kind}`} back={state.canOwner?{href:"/projects/"+encodeURIComponent(slug)+"/link-share",label:"Back to project share links"}:{href:"/profile/shares",label:"Back to my share links"}}/>
 {query.saved==="1"&&<StatusNotice tone="success">Share updated.</StatusNotice>}{query.error==="1"&&<StatusNotice tone="error">The share was not changed. Check the latest version and try again.</StatusNotice>}
 <p className="text-sm text-fg-secondary">An approved share link lets anyone with it read one copy, even if your project is hidden. Your other work and private replies stay private. The page names your project only while it is public and both author and owner agreed to name it. This link is not listed in DrashX search. Social sites may retain their preview after withdrawal.</p>
 <p className="font-medium">Status: {state.state==="none"?"Not shared":state.state==="pending"?"Awaiting owner approval":state.state==="shared"?"Shared by link":"Withdrawn"}</p>
 {!state.enabled&&<StatusNotice tone="warning">New shares are temporarily unavailable.</StatusNotice>}
 {review&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">Reviewed copy</h2><WorkReading work={review} preview/>
 <p className="text-sm text-fg-secondary">Hashtags: {[review.religionTag&&"#"+review.religionTag,review.projectTag&&"#"+review.projectTag,"#drashx"].filter(Boolean).join(" ")}</p>
 {state.state==="shared"&&!state.visible&&<StatusNotice tone="warning">The link is unavailable. A new share may be required.</StatusNotice>}{state.sourceChanged&&<StatusNotice tone="warning">Your current manuscript has changed. Changes are not included in this share.</StatusNotice>}
 {state.state==="shared"&&state.id&&state.visible&&<div className="flex flex-wrap items-center gap-3"><Link className="text-md-primary underline" href={linkSharePath(state.id)}>View shared copy</Link><PublishedWorkShareButton url={siteUrl()+linkSharePath(state.id)} workKind={kind}/></div>}
 {state.canOwner&&state.state==="pending"&&state.enabled&&!state.sourceChanged&&<form action={action} className="grid gap-2"><input type="hidden" name="mode" value="approve"/><input type="hidden" name="projectNameConsent" value="link-project-v1"/><input type="hidden" name="revision" value={state.revision}/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required/>I approve this exact copy, and the project name while the project is public, for anyone with the link.</label><PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Approving…">Approve link</PendingSubmitButton></form>}
 {withdrawable&&<form action={action}><input type="hidden" name="mode" value="withdraw"/><input type="hidden" name="revision" value={state.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Withdrawing…">{state.state==="pending"?"Cancel share request":"Withdraw link"}</PendingSubmitButton></form>}</section>}
 {writing&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">{review?"Review current text":"Review text to share"}</h2><WorkReading work={state.source} preview/>
 <form action={action} className="grid gap-3"><input type="hidden" name="mode" value="submit"/><input type="hidden" name="projectNameConsent" value="link-project-v1"/><input type="hidden" name="revision" value={state.revision}/><input type="hidden" name="hash" value={state.sourceHash}/>
 <label className="grid gap-1 text-sm">Author name (optional)<input name="byline" maxLength={80} autoComplete="off" defaultValue={name} className={accountControlClass}/></label>
 <ShareHashtagsField initial={hashtags}/>
 {review&&<p className="text-sm text-fg-secondary">Creating a replacement withdraws the old link.</p>}
 <label className="flex min-h-11 gap-2 items-start text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1"/>I have the right to share this exact text, footnotes, author name and hashtags, and the project name while the project is public, with anyone who has the link.</label>
 <PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Creating…">{state.canOwner?"Create share link":"Request owner approval"}</PendingSubmitButton></form></section>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="Share link" shape="list" back />}><Content {...props}/></Suspense>;}
