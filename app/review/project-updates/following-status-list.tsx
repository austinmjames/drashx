import {ChevronRight,UserRound} from "lucide-react";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {StatusNotice} from "@/app/components/status-notice";
import {ReviewStateCard} from "../review-state-card";
import {openFollowingStatusNotification} from "./actions";
import type {FollowingStatusEvent} from "@/lib/following-status";

export function FollowingStatusList({items}:{items:FollowingStatusEvent[]|null}){
 if(!items)return <StatusNotice tone="error">Status updates are unavailable right now.</StatusNotice>;
 if(!items.length)return <ReviewStateCard>No new status updates from people you follow.</ReviewStateCard>;
 return <ul aria-label="Following status updates" className="divide-y divide-border-subtle">
  {items.map(e=><li key={e.id}><form action={openFollowingStatusNotification}>
   <input type="hidden" name="event" value={e.id}/>
   <PendingSubmitButton preserveContent pendingLabel="Opening profile…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-md-surface-high text-fg-secondary"><UserRound className="size-4" aria-hidden="true"/></span>
    <span className="grid min-w-0 flex-1 gap-1">
     <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold"><bdi className="min-w-0 wrap-anywhere">{e.name}</bdi>{e.readAt===null&&<span className="size-2 shrink-0 rounded-full bg-inverted" aria-label="Unread"/>}</span>
     <span dir="auto" className="text-sm wrap-anywhere">{e.status}</span>
     <time className="text-xs text-fg-secondary" dateTime={e.createdAt}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(e.createdAt))}</time>
    </span>
    <ChevronRight className="mt-2 size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>
   </PendingSubmitButton>
  </form></li>)}
 </ul>;
}
