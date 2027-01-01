import Link from "next/link";
import {segmentClass} from "@/app/components/segment-class";
import {infoPillClass} from "@/app/components/neutral-pill";
import {Stars} from "@/app/components/star-rating";
import {StatusNotice} from "@/app/components/status-notice";
import {LocalTime} from "@/app/messages/local-time";
import {FEEDBACK_ADMIN_PAGE,feedbackAbout,type AdminFeedback} from "@/lib/voluntary-feedback";
import {FeedbackFilters,type FeedbackFilter} from "./feedback-filters";
import {FeedbackReview} from "./feedback-review";

const status={pending:"To review",approved:"Public",hidden:"Hidden"} as const;
/** Everything people sent, honest low ratings included. Only a shared, reviewed one is ever public. */
export function FeedbackPanel({rows,filter}:{rows:AdminFeedback[]|null;filter:FeedbackFilter}){
 return <section aria-labelledby="admin-feedback" className="grid min-w-0 gap-3"><h2 id="admin-feedback" className="sr-only">Feedback</h2>
  <FeedbackFilters filter={filter}/>
  {!rows?<StatusNotice tone="error" retry>Feedback could not be loaded.</StatusNotice>
   :!rows.length?<p className="py-8 text-center text-sm text-fg-secondary">No feedback in this range.</p>
   :<ul className="grid min-w-0 gap-3">{rows.map(row=><li key={row.id} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4">
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm"><Stars rating={row.rating} small/><span>{feedbackAbout[row.surface]}</span>{row.internal&&<span className="text-fg-secondary">Internal</span>}<span className="ms-auto text-xs text-fg-secondary"><LocalTime value={row.createdAt}/></span></div>
    {row.comment&&<blockquote dir="auto" className="min-w-0 text-base whitespace-pre-wrap wrap-anywhere">{row.comment}</blockquote>}
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-fg-secondary"><span className={infoPillClass}>{row.publicOptIn?status[row.moderationStatus]:"Private"}</span>{row.displayName&&<bdi className="min-w-0 wrap-anywhere">{row.displayName}</bdi>}{row.publicOptIn&&<FeedbackReview key={row.revision} row={row}/>}</div>
   </li>)}</ul>}
  {rows&&rows.length===FEEDBACK_ADMIN_PAGE&&<Link prefetch={false} href={`/admin?${new URLSearchParams({tab:"feedback",period:filter.period,cohort:filter.cohort,...(filter.surface?{surface:filter.surface}:{}),before:String(rows.at(-1)!.id)})}`} className={`${segmentClass} mx-auto px-5`}>Older feedback</Link>}
 </section>;
}
