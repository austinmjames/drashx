import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";
import { loadInviteCreditOptions } from "@/lib/publication-credit-data";
import type { Metadata } from "next";
import { Suspense } from "react";
import { currentUser } from "@/lib/supabase/server";
import { loadAcceptanceGate } from "@/lib/legal-gate";
import { loadOwnProfile } from "@/lib/profile-db";
import { needsDetailsPrompt } from "@/lib/profile";
import { Skeleton } from "@/app/components/skeleton";
import { JoinInvitationClient } from "./join-invitation-client";

export const metadata:Metadata={title:"Single-use project invitation · DrashX",robots:{index:false,follow:false}};
export default function JoinPage(){return <main className={pageFrame("narrow")}><PageHeader title="Project invitation" /><Suspense fallback={<Skeleton className="h-32 w-full"/>}><JoinState/></Suspense></main>;}
async function JoinState(){
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return <JoinInvitationClient gate="guest"/>;
 const [acceptance,profile]=await Promise.all([loadAcceptanceGate(supabase,user.id),loadOwnProfile(supabase,user.id)]);
 if(acceptance.state==="pending")return <JoinInvitationClient gate="legal"/>;
 if(acceptance.state!=="current")return <JoinInvitationClient gate="unavailable"/>;
 if(profile.ok&&needsDetailsPrompt(profile.profile))return <JoinInvitationClient gate="details"/>;
 return <JoinInvitationClient gate="ready" creditOptions={await loadInviteCreditOptions(supabase)}/>;
}
