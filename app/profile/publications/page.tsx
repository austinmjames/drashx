import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {PrivateContributionTotals} from "@/app/components/profile-portfolio";
import {decodeContributionTotals,decodePortfolioState} from "@/lib/profile-portfolio";
import {PortfolioPanel} from "./portfolio-panel";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { decodeManagedWorks,publicWorkPath } from "@/lib/public-work-publication";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import { withdrawOwnWork } from "./actions";
export const metadata={title:"My published works · DrashX",robots:{index:false,follow:false}};
type Props={searchParams:Promise<{saved?:string;error?:string;portfolioSaved?:string;portfolioError?:string;q?:string}>};
async function Content({searchParams}:Props){
 await connection();
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/publications");
 const query=await searchParams,q=typeof query.q==="string"?query.q.slice(0,100):"";
 const [result,portfolioResult,totalsResult]=await Promise.all([supabase.rpc("my_work_publications"),supabase.rpc("my_profile_portfolio",{p_query:q}),supabase.rpc("my_profile_contribution_totals")]);
 const works=decodeManagedWorks(result.data),portfolio=portfolioResult.error?null:decodePortfolioState(portfolioResult.data),totals=totalsResult.error?null:decodeContributionTotals(totalsResult.data);
 return <main className={pageFrame()}><PageHeader title="My published works" back={{href:"/profile",label:"Back to profile"}}/>
 {totals&&<PrivateContributionTotals value={totals}/>}
 {query.portfolioSaved==="1"&&<StatusNotice tone="success">Portfolio settings saved.</StatusNotice>}{query.portfolioError==="1"&&<StatusNotice tone="error">Portfolio settings were not changed. Review your selections and consent, then try again.</StatusNotice>}
 {portfolio&&<PortfolioPanel state={portfolio} query={q}/>}
 <h2 className="text-lg font-semibold">Manage public copies</h2><p className="text-sm text-fg-secondary">You can withdraw your public copies even after leaving a project.</p>
 {query.saved==="1"&&<StatusNotice tone="success">Public copy withdrawn.</StatusNotice>}{query.error==="1"&&<StatusNotice tone="error">The public copy was not changed. Try again.</StatusNotice>}
 {result.error?<StatusNotice tone="error" retry>Publication management is currently unavailable.</StatusNotice>:works.length===0?<EmptyState>No publications yet.</EmptyState>:<ul className="grid gap-2">{works.map(work=><li key={work.id} className="grid gap-2 rounded-xl bg-md-surface-container p-3"><p className="font-medium wrap-anywhere">{work.title}</p><p className="text-sm text-fg-secondary">{work.reference} · {work.state}</p>{work.visible&&<Link href={publicWorkPath(work.id)} className="text-md-primary underline">View public copy</Link>}{work.state!=="withdrawn"&&<form action={withdrawOwnWork}><input type="hidden" name="id" value={work.id}/><input type="hidden" name="revision" value={work.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Withdrawing…">Withdraw</PendingSubmitButton></form>}</li>)}</ul>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="My published works" shape="list" back />}><Content {...props}/></Suspense>;}
