import Link from "next/link";
import {Stars} from "@/app/components/star-rating";
import {readPublicReviews} from "@/lib/feedback-server";
import type {PublicFeedbackPage,PublicFeedbackReview} from "@/lib/voluntary-feedback";

type Shown=Extract<PublicFeedbackPage,{visible:true}>;
export function ReviewTotals({page}:{page:Shown}){return <p className="text-sm text-fg-secondary-elevated tabular-nums">{page.average} out of 5, from {page.count.toLocaleString("en-US")} reviews</p>;}
/** What people wrote is shown as plain text only. */
export function ReviewItem({review}:{review:PublicFeedbackReview}){
 return <li className="grid min-w-0 content-start gap-2 rounded-2xl bg-md-surface-container p-4"><Stars rating={review.rating} small/>
  {review.comment&&<blockquote dir="auto" className="min-w-0 whitespace-pre-wrap wrap-anywhere">{review.comment}</blockquote>}
  <p className="text-sm text-fg-secondary"><bdi className="wrap-anywhere">{review.displayName}</bdi></p></li>;
}
/** The homepage's few reviews. Nothing shows until five people have shared one and each was reviewed. */
export async function HomeReviews({className}:{className:string}){
 const page=await readPublicReviews(0,4);
 if(!page)return null;
 return <section className={className} aria-labelledby="reviews-title">
  <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2"><div><h2 id="reviews-title" className="font-display text-3xl font-semibold tracking-[-0.03em]">What readers say</h2><div className="mt-2"><ReviewTotals page={page}/></div></div>
   <Link prefetch={false} href="/reviews" className="inline-flex min-h-11 items-center rounded-lg text-sm text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">See all reviews</Link></div>
  <ul className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2">{page.reviews.map((review,index)=><ReviewItem key={index} review={review}/>)}</ul>
 </section>;
}
