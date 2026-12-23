export const metadata={title:"Continue to project · DrashX",robots:{index:false,follow:false}};
import {Suspense} from "react";
import {redirect} from "next/navigation";
import {discussionUuid} from "@/lib/project-announcement-discussion";
import {currentUser} from "@/lib/supabase/server";
import {loadAcceptanceGate} from "@/lib/legal-gate";
import {ResumeCommunityIntent} from "./resume";
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 return <Suspense fallback={<main className="mx-auto p-6" role="status">Returning to the project…</main>}><Resume searchParams={searchParams}/></Suspense>;
}
async function Resume({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {nonce,project}=await searchParams;
 if(!discussionUuid(nonce)||!discussionUuid(project))redirect("/projects");
 const {supabase,user}=await currentUser(),next="/community-intent?"+new URLSearchParams({nonce,project});
 if(!supabase||!user)redirect("/login?next="+encodeURIComponent(next));
 if((await loadAcceptanceGate(supabase,user.id)).state!=="current")redirect("/legal/accept?next="+encodeURIComponent(next));
 return <ResumeCommunityIntent nonce={nonce} project={project}/>;
}
