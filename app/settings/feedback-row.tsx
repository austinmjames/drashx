import Link from "next/link";
import {ChevronRight,MessageSquarePlus} from "lucide-react";
import {readMyFeedback} from "@/lib/feedback-server";

/** Shown while feedback is open, and afterward to whoever has some to change or erase. */
export async function FeedbackRow(){
 const mine=await readMyFeedback(true);
 if(!mine||!mine.feedback.canSubmit&&mine.feedback.rating===null)return null;
 return <li><Link prefetch={false} href="/settings/feedback" className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><MessageSquarePlus className="size-4 shrink-0 text-fg-secondary" aria-hidden="true"/><span className="flex-1">{mine.feedback.rating===null?"Send feedback":"Your feedback"}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></Link></li>;
}
