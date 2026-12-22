"use client";

import { UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SelectMenu } from "@/app/components/select-menu";
import { reviewFilterStatus,reviewHref,reviewWithoutCursor,type ReviewQuery,type ReviewStatus } from "@/lib/personal-review";

const statusClass="flex min-h-11 flex-1 items-center justify-center rounded-full px-2.5 text-sm text-fg-secondary aria-[current=page]:bg-md-secondary-container aria-[current=page]:font-medium aria-[current=page]:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
export function NotificationFilters({query,authors}:{query:ReviewQuery;authors:readonly {value:string;label:string}[]}){
 const router=useRouter(),status=reviewFilterStatus(query),base=reviewWithoutCursor(query);
 const options=[{value:"",label:"All people"},...authors];
 if(query.user&&!authors.some(option=>option.value===query.user))options.push({value:query.user,label:"Unavailable collaborator"});
 return <div className="flex min-w-0 flex-wrap items-center gap-2" aria-label="Notification filters" role="group">
  <nav aria-label="Notification status" className="flex min-w-0 flex-1 gap-1 rounded-full bg-md-surface-container p-1 sm:flex-none">
   {(["unresolved","all"] as ReviewStatus[]).map(value=><Link key={value} className={statusClass} href={reviewHref({...base,status:value})} prefetch={false} aria-current={status===value?"page":undefined}>{value==="all"?"All":"Unresolved"}</Link>)}
  </nav>
  <div className="min-w-0 max-w-full flex-1 sm:max-w-[16rem]">
   <SelectMenu label="Review collaborator" options={options} value={query.user??""} fullWidth icon={<UsersRound aria-hidden="true" className="size-4 shrink-0"/>}
    onChange={value=>router.push(reviewHref({...base,user:value||undefined}))}/>
  </div>
 </div>;
}
