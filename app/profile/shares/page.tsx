import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import {redirect} from "next/navigation";
import {connection} from "next/server";
import Link from "next/link";
import {currentUser} from "@/lib/supabase/server";
import {decodeManagedLinkShares,linkSharePath} from "@/lib/link-share";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
import {StatusNotice} from "@/app/components/status-notice";
import {withdrawOwnLink} from "./actions";
export const metadata={title:"My share links · DrashX",robots:{index:false,follow:false}};
async function Content({searchParams}:{searchParams:Promise<{saved?:string;error?:string}>}){
 await connection();
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/shares");
 const r=await supabase.rpc("my_link_shares"),shares=decodeManagedLinkShares(r.data),query=await searchParams;
 return <main className={pageFrame()}><PageHeader title="My share links" back={{href:"/profile",label:"Back to profile"}}/>
 {query.saved==="1"&&<StatusNotice tone="success">Link withdrawn.</StatusNotice>}{query.error==="1"&&<StatusNotice tone="error">The link was not changed. Try again.</StatusNotice>}
 {r.error?<StatusNotice tone="error" retry>Share management is currently unavailable.</StatusNotice>:shares.length===0?<EmptyState>No share links yet.</EmptyState>:<ul className="grid gap-2">{shares.map(s=><li key={s.id} className="grid gap-2 rounded-xl bg-md-surface-container p-3"><p className="font-medium wrap-anywhere">{s.title}</p><p className="text-sm text-fg-secondary">{s.reference} · {s.state}</p>{s.visible&&<Link className="text-md-primary underline" href={linkSharePath(s.id)}>View shared copy</Link>}{s.state!=="withdrawn"&&<form action={withdrawOwnLink}><input type="hidden" name="id" value={s.id}/><input type="hidden" name="revision" value={s.revision}/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Withdrawing…">{s.state==="pending"?"Cancel share request":"Withdraw link"}</PendingSubmitButton></form>}</li>)}</ul>}
 </main>;
}
export default function Page(props:Parameters<typeof Content>[0]){return <Suspense fallback={<PageLoading title="My share links" shape="list" back />}><Content {...props}/></Suspense>;}
