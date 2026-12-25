"use client";
import {useSyncExternalStore} from "react";
import Link from "next/link";
import {CalendarDays,ChevronRight} from "lucide-react";

const subscribe=()=>()=>{};
const clientReady=()=>true;
const serverReady=()=>false;

/** A request-personalized row must not insert server HTML into a partially
 * prerendered list boundary before the matching streamed browser data arrives.
 * Eligibility is still decided by the authorized server account lookup. */
export function DailyVerseResourceRow({eligible}:{eligible:boolean}){
 const ready=useSyncExternalStore(subscribe,clientReady,serverReady);
 if(!eligible||!ready)return null;
 return <li><Link href="/browse/verse-of-the-day" prefetch={false} className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><CalendarDays aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">Verse of the day</span><span className="text-xs text-fg-secondary">Read and share a daily passage from your selected tradition.</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></Link></li>;
}
