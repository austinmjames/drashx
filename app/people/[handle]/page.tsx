import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { isPublishedProfile, publishedPreview } from "@/lib/public-profile";
import { ProfileCard } from "@/app/profile/profile-card";
import { Skeleton } from "@/app/components/skeleton";

export const metadata: Metadata={title:"Public profile · DrashX",robots:{index:false,follow:true}};

async function PublicProfile({params}:{params:Promise<{handle:string}>}) {
  const {handle}=await params;
  if(!/^[a-z][a-z0-9-]{2,29}$/.test(handle))notFound();
  await connection();
  const {url,key,configured}=supabaseEnv();
  const db=configured?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null;
  if(!db)notFound();
  const {data,error}=await db.rpc("read_public_profile",{p_handle:handle});
  if(error||!isPublishedProfile(data))notFound();
  return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6"><ProfileCard preview={publishedPreview(data)} publicHeading/></main>;
}

export default function Page(props:Parameters<typeof PublicProfile>[0]){
  return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><PublicProfile {...props}/></Suspense>;
}
