import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { accountButtonClass,accountControlClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {publicAuthorName} from "@/lib/share-form-defaults";
import {siteUrl} from "@/lib/site-url";
import { WorkReading } from "@/app/components/public-work-reading";
import { decodeWorkState,isWorkKind,publicWorkPath } from "@/lib/public-work-publication";
import { publicationContext } from "../../context";
import { changeWorkPublication } from "../../actions";
export const metadata={title:"Review publication · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{slug:string;kind:string;sourceId:string}>;searchParams:Promise<{saved?:string;error?:string}>};
async function Content({params,searchParams}:Props){
 const {slug,kind,sourceId}=await params,id=Number(sourceId);if(!isWorkKind(kind)||!Number.isSafeInteger(id)||id<1)notFound();
 const {supabase,project,user}=await publicationContext(slug);
 const result=await supabase.rpc("my_work_publication",{p_project:project.id,p_kind:kind,p_id:id});
 const state=result.error?null:decodeWorkState(result.data);
 if(!state||!state.canAuthor&&!state.canOwner)notFound();
 const query=await searchParams,action=changeWorkPublication.bind(null,slug,kind,id);
 const canSubmit=state.canAuthor&&state.enabled&&state.projectVisible;
 const showApproval=state.canOwner&&state.state==="pending"&&state.enabled&&state.projectVisible&&!state.sourceChanged;
 const name=state.snapshot?state.snapshot.byline??"":canSubmit?await publicAuthorName(supabase,user.id):"";
 return <main className={pageFrame()}>
 <PageHeader title="Review publication" back={{href:"/projects/"+encodeURIComponent(slug)+"/publication",label:"Back to publications"}}/>
 {query.saved==="1"&&<StatusNotice tone="success">Publication status updated.</StatusNotice>}
 {query.error==="1"&&<StatusNotice tone="error">Publication was not changed. Review the latest version and try again.</StatusNotice>}
 <p className="text-sm text-fg-secondary">Public copies are read-only and searchable by anyone. Private replies, edit history and project access are never included. Publish only text you have the right to share.</p>
 <p className="font-medium">Status: {state.state==="none"?"Private":state.state==="pending"?"Awaiting owner approval":state.state==="published"?"Approved":"Withdrawn"}</p>
 {!state.enabled&&<StatusNotice tone="warning">New publications are temporarily unavailable.</StatusNotice>}
 {state.enabled&&!state.projectVisible&&<StatusNotice tone="warning">This project must be public before publishing individual works.</StatusNotice>}
 {state.snapshot&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">{state.state==="published"?"Approved public copy":"Requested public copy"}</h2><WorkReading work={state.snapshot} preview/>
 {state.sourceChanged&&<p className="text-sm text-fg-secondary">The source has changed. The reviewed copy does not update automatically.</p>}
 {state.state==="published"&&state.id&&state.projectVisible&&state.enabled&&<div className="flex flex-wrap items-center gap-3"><Link className="text-md-primary underline" href={publicWorkPath(state.id)}>View public copy</Link><PublishedWorkShareButton url={siteUrl()+publicWorkPath(state.id)} workKind={kind}/></div>}
 {showApproval&&<form action={action} className="grid gap-2"><input type="hidden" name="mode" value="approve"/><input type="hidden" name="revision" value={state.revision}/><label className="flex min-h-11 items-center gap-2 text-sm"><input required type="checkbox" name="consent" value="yes"/>I approve this exact public copy.</label><PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Approving…">Approve publication</PendingSubmitButton></form>}
 {(state.state==="published"||state.state==="pending")&&<form action={action}><input type="hidden" name="mode" value="withdraw"/><input type="hidden" name="revision" value={state.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel={kind==="commentary"&&state.state==="published"?"Unpublishing…":"Withdrawing…"}>{kind!=="commentary"?"Withdraw public copy":state.state==="published"?"Unpublish":"Withdraw request"}</PendingSubmitButton></form>}
 </section>}
 {canSubmit&&<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">Review current source</h2><WorkReading work={state.source} preview/>
 <form action={action} className="grid gap-3"><input type="hidden" name="mode" value="submit"/><input type="hidden" name="revision" value={state.revision}/><input type="hidden" name="hash" value={state.sourceHash}/>
 <label className="grid gap-1 text-sm">Author name (optional)<input className={accountControlClass} name="byline" maxLength={80} defaultValue={name} autoComplete="off"/></label>
 <p className="text-xs text-fg-secondary">Leave blank to omit your name.</p>
 <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1"/>I consent to publishing this exact text, footnotes and author name publicly.</label>
 <PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Submitting…">{state.canOwner?"Publish reviewed copy":"Request owner approval"}</PendingSubmitButton></form></section>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="Publication" shape="list" back />}><Content {...props}/></Suspense>;}
