import { StatusNotice } from "@/app/components/status-notice";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {publicationContext} from "../publication/context";
import {decodeManagedLinkShares,linkShareReviewPath} from "@/lib/link-share";
export const metadata={title:"Project share links · DrashX",robots:{index:false,follow:false}};
async function Content({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params,{supabase,project,user}=await publicationContext(slug);if(project.owner_id!==user.id)notFound();
 const r=await supabase.rpc("project_link_shares",{p_project:project.id}),shares=decodeManagedLinkShares(r.data);
 return <main className="mx-auto grid w-full min-w-0 max-w-3xl gap-3 p-4"><PageHeader title="Project share links" back={{href:"/projects/"+encodeURIComponent(slug),label:"Back to project"}}/>
 <p className="text-sm text-fg-secondary">Each link shows one approved copy. The rest of the project stays private.</p>
 {r.error?<StatusNotice tone="error" retry>Share management is currently unavailable.</StatusNotice>:shares.length===0?<p>No share requests yet.</p>:<ul className="grid gap-2">{shares.map(s=>s.sourceId&&<li key={s.id} className="rounded-xl bg-md-surface-container p-3"><Link className="block min-h-11" href={linkShareReviewPath(slug,s.kind,s.sourceId)}><span className="block font-medium wrap-anywhere">{s.title}</span><span className="text-sm text-fg-secondary">{s.reference} · {s.state}</span></Link></li>)}</ul>}
 </main>;
}
export default function Page(props:Parameters<typeof Content>[0]){return <Suspense fallback={<PageLoading title="Project share links" shape="list" back />}><Content {...props}/></Suspense>;}
