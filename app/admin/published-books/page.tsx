import type {Metadata} from "next";
import Link from "next/link";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {PublicBook} from "@/app/components/public-book";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {PageLoading} from "@/app/components/page-loading";
import {segmentClass,segmentTrackClass} from "@/app/components/segment-class";
import {StatusNotice} from "@/app/components/status-notice";
import {decodePublishedBookReviews,PUBLISHED_BOOK_REVIEW_PAGE} from "@/lib/published-book-contract";
import {readAdminAccess} from "@/lib/site-admin-server";
import {publishedBooksEnabled} from "@/lib/published-books-server";
import {currentUser} from "@/lib/supabase/server";
import {BookReview} from "./book-review";

type Props={searchParams:Promise<{show?:string|string[];after?:string|string[]}>};
export const metadata:Metadata={title:"Published books · Admin · DrashX",robots:{index:false,follow:false}};
const link=`${segmentClass} px-5`,base="/admin/published-books";
/** Works while the feature is switched off, so an approval can always be taken back. */
async function Content({searchParams}:Props){
 const [query,{supabase,user}]=await Promise.all([searchParams,currentUser()]);
 if(!supabase||!user)redirect("/login?next=/admin/published-books");
 if(!await readAdminAccess())notFound();
 const shown=query.show==="public",declined=query.show==="declined",queue=shown?"approved":declined?"declined":"pending",after=typeof query.after==="string"&&/^[1-9]\d{0,14}$/.test(query.after)?Number(query.after):0;
 const {data,error}=await supabase.rpc("admin_published_books",{p_state:queue,p_after:after}),rows=error?null:decodePublishedBookReviews(data),page=rows?.slice(0,PUBLISHED_BOOK_REVIEW_PAGE);
 return <main className={pageFrame()}><PageHeader title="Published books" back={{href:"/admin",label:"Back to Admin"}}/>
  <nav aria-label="Published books" className={`${segmentTrackClass} flex max-w-full flex-wrap w-fit`}><Link prefetch={false} href={base} aria-current={queue==="pending"?"page":undefined} className={link}>To review</Link><Link prefetch={false} href={`${base}?show=public`} aria-current={shown?"page":undefined} className={link}>Approved</Link><Link prefetch={false} href={`${base}?show=declined`} aria-current={declined?"page":undefined} className={link}>Declined</Link></nav>
  {!page?<StatusNotice tone="error" retry>Books could not be loaded.</StatusNotice>
   :!page.length?<p className="py-8 text-center text-sm text-fg-secondary">{shown?"No approved books.":declined?"No declined books.":"No books to review."}</p>
   :<>{queue==="pending"&&<p className="text-sm text-fg-secondary">Before you approve, open the link. Check that it is this book by this author, and that the project owner may list it.</p>}<ul className="grid min-w-0 gap-3">{page.map(book=><li key={`${book.projectId}-${book.revision}`} className="grid min-w-0 gap-2"><PublicBook book={book} project/><BookReview book={book} approvalEnabled={publishedBooksEnabled()}/></li>)}</ul></>}
  {rows&&rows.length>PUBLISHED_BOOK_REVIEW_PAGE&&<Link prefetch={false} href={`${base}?${shown?"show=public&":declined?"show=declined&":""}after=${page!.at(-1)!.projectId}`} className={`${link} mx-auto`}>More books</Link>}
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="Published books" back shape="list"/>}><Content {...props}/></Suspense>;}
