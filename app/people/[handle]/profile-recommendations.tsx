import Link from "next/link";
import { BookOpen, UserRound } from "lucide-react";
import { currentUser } from "@/lib/supabase/server";
import { decodeProfileRecommendations, type ProfileRecommendations as Recommendations } from "@/lib/profile-recommendations";
import { FollowProfileButton, GuestFollowProfileLink } from "./follow-profile";
import { IdentityCardTrigger } from "@/app/components/identity-card-provider";
import { FollowProject } from "@/app/components/project-community-controls";

export function RecommendationList({items,signedIn}:{items:Recommendations;signedIn:boolean}){
  if(!items.people.length&&!items.projects.length)return null;
  return <aside aria-label="Recommendations" className="grid min-w-0 self-start gap-4 rounded-2xl bg-md-surface-container p-4">
    <h2 className="text-lg font-semibold">Recommended for you</h2>
    {!!items.people.length&&<section className="grid gap-1" aria-label="People to follow">
      <h3 className="text-sm font-medium text-fg-secondary">People to follow</h3>
      <ul className="divide-y divide-border-subtle">{items.people.map(person=><li key={person.handle} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2">
        <IdentityCardTrigger username={person.handle} fallbackHref={"/people/"+person.handle} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-focus-ring">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-md-primary-container text-md-on-primary-container"><UserRound className="size-5" aria-hidden="true"/></span><span className="min-w-0 wrap-anywhere"><span className="block text-sm font-medium" dir="auto">{person.public_name}</span><span className="block text-xs text-fg-secondary">@{person.handle}</span></span>
        </IdentityCardTrigger>
        {signedIn?<FollowProfileButton handle={person.handle} initial={{following:false,canFollow:true,mutual:false}} compact/>:<GuestFollowProfileLink handle={person.handle} compact/>}
      </li>)}</ul>
    </section>}
    {!!items.projects.length&&<section className="grid gap-1" aria-label="Projects to follow">
      <h3 className="text-sm font-medium text-fg-secondary">Projects to follow</h3>
      <ul className="divide-y divide-border-subtle">{items.projects.map(project=><li key={project.public_id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2">
        <Link href={"/published-projects/"+project.public_id} prefetch={false} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-md-secondary-container text-md-on-secondary-container"><BookOpen className="size-5" aria-hidden="true"/></span><span className="min-w-0 wrap-anywhere" dir="auto">{project.title}</span>
        </Link>
        <FollowProject publicId={project.public_id} available following={false} signedIn={signedIn} compact label={project.title}/>
      </li>)}</ul>
    </section>}
  </aside>;
}
export async function readProfileRecommendations(handle:string){
  const {supabase,user}=await currentUser();
  if(!supabase)return null;
  const {data,error}=await supabase.rpc("read_profile_recommendations",{p_handle:handle});
  const items=error?null:decodeProfileRecommendations(data);
  return items&&(items.people.length||items.projects.length)?{items,signedIn:!!user}:null;
}
