import type {Metadata} from "next";
import Link from "next/link";
import {Suspense} from "react";
import {notFound} from "next/navigation";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {PageLoading} from "@/app/components/page-loading";
import {ReviewItem,ReviewTotals} from "@/app/components/public-reviews";
import {segmentClass} from "@/app/components/segment-class";
import {readPublicReviews} from "@/lib/feedback-server";

const PAGE=12;
type Search=Promise<{page?:string|string[]}>;
// Kept out of search results, sitemaps and structured data until that is approved (AUS-278).
export const metadata:Metadata={title:"Reviews · DrashX",robots:{index:false,follow:true}};
async function Content({searchParams}:{searchParams:Search}){
 const {page:raw}=await searchParams,number=typeof raw==="string"&&/^[1-9]\d{0,4}$/.test(raw)?Number(raw):1;
 const page=await readPublicReviews((number-1)*PAGE,PAGE);
 if(!page||!page.reviews.length)notFound();
 return <main id="main" className={pageFrame()}><PageHeader title="Reviews"/><ReviewTotals page={page}/>
  <ul className="grid min-w-0 gap-3">{page.reviews.map((review,index)=><ReviewItem key={index} review={review}/>)}</ul>
  {(number>1||page.hasMore)&&<nav aria-label="Review pages" className="flex justify-between">{number>1?<Link prefetch={false} href={number===2?"/reviews":`/reviews?page=${number-1}`} className={`${segmentClass} px-5`}>Previous</Link>:<span/>}{page.hasMore&&<Link prefetch={false} href={`/reviews?page=${number+1}`} className={`${segmentClass} px-5`}>Next</Link>}</nav>}
 </main>;
}
export default function Page({searchParams}:{searchParams:Search}){return <Suspense fallback={<PageLoading title="Reviews" shape="list"/>}><Content searchParams={searchParams}/></Suspense>;}
