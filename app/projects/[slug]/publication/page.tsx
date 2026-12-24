import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import Link from "next/link";
import {publicationContext} from "./context";
import {decodeManagedWorks,decodePreviewChoices,workReviewPath} from "@/lib/public-work-publication";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
import {StatusNotice} from "@/app/components/status-notice";
import {savePreviews,withdrawProjectWork} from "./actions";
import {PreviewPicker} from "./preview-picker";
import {PageBackLink} from "@/app/components/page-back-link";
export const metadata={title:"Project publications · DrashX",robots:{index:false,follow:false}};
async function Content({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{saved?:string;error?:string}>}){
 const {slug}=await params,{supabase,user,project}=await publicationContext(slug);
 const result=await supabase.rpc("project_work_publications",{p_project:project.id}),works=decodeManagedWorks(result.data),query=await searchParams;
 const choice=project.owner_id===user.id?await supabase.rpc("my_project_previews",{p_project:project.id}):null,previews=choice&&!choice.error?decodePreviewChoices(choice.data):null;
 return <main className="mx-auto grid w-full min-w-0 max-w-3xl content-start gap-3 p-4"><div className="flex items-center gap-2"><PageBackLink href={"/projects/"+encodeURIComponent(slug)} label="Back to project"/><h1 className="text-xl font-semibold">Publications</h1></div>
 {query.saved==="1"&&<StatusNotice tone="success">Public copy withdrawn.</StatusNotice>}{query.error==="1"&&<StatusNotice tone="error">Public copy was not changed. Try again.</StatusNotice>}
 <p className="text-sm text-fg-secondary">Authors can review and request publication from an individual commentary or article. The owner approves each exact copy before it appears publicly.</p>
 {result.error?<p role="status">Publication management is currently unavailable.</p>:works.length===0?<p>No publication requests yet.</p>:<ul className="grid gap-2">{works.map(work=>work.kind&&work.sourceId?<li key={work.id} className="grid gap-2 rounded-xl bg-md-surface-container p-3"><Link href={workReviewPath(slug,work.kind,work.sourceId)} className="block rounded-xl"><span className="block font-medium wrap-anywhere">{work.title}</span><span className="text-sm text-fg-secondary">{work.reference} · {work.state}</span></Link>{work.state!=="withdrawn"&&<form action={withdrawProjectWork.bind(null,slug)}><input type="hidden" name="id" value={work.id}/><input type="hidden" name="revision" value={work.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Withdrawing…">Withdraw</PendingSubmitButton></form>}</li>:null)}</ul>}
 {previews&&previews.works.length>0&&<PreviewPicker key={previews.revision} initial={previews} save={savePreviews.bind(null,slug)}/>}</main>;
}
export default function Page(props:Parameters<typeof Content>[0]){return <Suspense fallback={<PageLoading title="Publications" shape="list" back />}><Content {...props}/></Suspense>;}
