import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {publicationContext} from "../../../publication/context";
import {changeLinkShare} from "../../actions";
import {canWithdrawLinkShare,decodeLinkShareState,linkSharePath} from "@/lib/link-share";
import {isWorkKind} from "@/lib/public-work-publication";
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
 const {supabase,project}=await publicationContext(slug);
 const r=await supabase.rpc("my_link_share",{p_project:project.id,p_kind:kind,p_source:id}),state=r.error?null:decodeLinkShareState(r.data);
 if(!state||(!state.canOwner&&!state.canAuthor))notFound();
 const query=await searchParams,action=changeLinkShare.bind(null,slug,kind,id),withdrawable=canWithdrawLinkShare(state);
 const review=withdrawable?state.snapshot:null;
 return <main className={pageFrame()}>
 <PageHeader title={`Share ${kind}`} back={state.canOwner?{href:"/projects/"+encodeURIComponent(slug)+"/link-share",label:"Back to project share links"}:{href:"/profile/shares",label:"Back to my share links"}}/>
 {query.saved==="1"&&<StatusNotice tone="success">Share updated.</StatusNotice>}{query.error==="1"&&<StatusNotice tone="error">The share was not changed. Check the latest version and try again.</StatusNotice>}
 <p className="text-sm text-fg-secondary">An approved share link lets anyone with it read one copy, even if your project is hidden. Your other work, project details and private replies stay private. This link is not listed in DrashX search. Social sites may retain their preview after withdrawal.</p>
 <p className="font-medium">Status: {state.state==="none"?"Not shared":state.state==="pending"?"Awaiting owner approval":state.state==="shared"?"Shared by link":"Withdrawn"}</p>
 {!state.enabled&&<StatusNotice tone="warning">New shares are temporarily unavailable.</StatusNotice>}
 {review&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">Reviewed copy</h2><WorkReading work={review} preview/>
 <p className="text-sm text-fg-secondary">Share tags: {[review.religionTag&&"#"+review.religionTag,"#drashx",review.projectTag&&"#"+review.projectTag].filter(Boolean).join(" ")}</p>
 {state.state==="shared"&&!state.visible&&<StatusNotice tone="warning">The link is unavailable. A new share may be required.</StatusNotice>}{state.sourceChanged&&<StatusNotice tone="warning">Your current manuscript has changed. Changes are not included in this share.</StatusNotice>}
 {state.state==="shared"&&state.id&&state.visible&&<div className="flex flex-wrap items-center gap-3"><Link className="text-md-primary underline" href={linkSharePath(state.id)}>View shared copy</Link><PublishedWorkShareButton url={siteUrl()+linkSharePath(state.id)} workKind={kind}/></div>}
 {state.canOwner&&state.state==="pending"&&state.enabled&&!state.sourceChanged&&<form action={action} className="grid gap-2"><input type="hidden" name="mode" value="approve"/><input type="hidden" name="revision" value={state.revision}/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required/>I approve this exact copy for anyone with the link.</label><PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Approving…">Approve link</PendingSubmitButton></form>}
 {withdrawable&&<form action={action}><input type="hidden" name="mode" value="withdraw"/><input type="hidden" name="revision" value={state.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Withdrawing…">{state.state==="pending"?"Cancel share request":"Withdraw link"}</PendingSubmitButton></form>}</section>}
 {state.canAuthor&&state.enabled&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">{review?"Review current text":"Review text to share"}</h2><WorkReading work={state.source} preview/>
 <form action={action} className="grid gap-3"><input type="hidden" name="mode" value="submit"/><input type="hidden" name="revision" value={state.revision}/><input type="hidden" name="hash" value={state.sourceHash}/>
 <label className="grid gap-1 text-sm">Byline (optional)<input name="byline" maxLength={80} autoComplete="off" defaultValue={review?.byline??""} className={accountControlClass}/></label>
 <label className="grid gap-1 text-sm">Project hashtag (optional)<input name="projectTag" maxLength={40} pattern="[\p{L}\p{N}\p{M}_]+" autoComplete="off" defaultValue={review?.projectTag??""} className={accountControlClass}/></label>
 <label className="grid gap-1 text-sm">Religion hashtag (optional)<input name="religionTag" maxLength={40} pattern="[\p{L}\p{N}\p{M}_]+" autoComplete="off" defaultValue={review?.religionTag??""} className={accountControlClass}/></label>
 <p className="text-xs text-fg-secondary">Optional tags are public. Use letters, numbers or underscores; private profile and project details are never automatically included.</p>
 {review&&<p className="text-sm text-fg-secondary">Creating a replacement withdraws the old link.</p>}
 <label className="flex min-h-11 gap-2 items-start text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1"/>I have the right to share this exact text, footnotes, byline and optional tags with anyone who has the link.</label>
 <PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Creating…">{state.canOwner?"Create share link":"Request owner approval"}</PendingSubmitButton></form></section>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="Share link" shape="list" back />}><Content {...props}/></Suspense>;}
