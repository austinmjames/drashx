import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound} from "next/navigation";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {PageLoading} from "@/app/components/page-loading";
import {PublicBook} from "@/app/components/public-book";
import {readPublishedBooks} from "@/lib/published-books-server";

// Kept out of search results, sitemaps and structured data until that is approved (AUS-284).
export const metadata:Metadata={title:"Published books · DrashX",robots:{index:false,follow:true}};
async function Content(){
 const books=await readPublishedBooks();if(!books)notFound();
 return <main id="main" className={pageFrame()}><PageHeader title="Published books"/>
  <ul className="grid min-w-0 gap-3 sm:grid-cols-2">{books.map(book=><li key={book.publicId} className="grid min-w-0"><PublicBook book={book} project/></li>)}</ul>
 </main>;
}
export default function Page(){return <Suspense fallback={<PageLoading title="Published books" shape="list"/>}><Content/></Suspense>;}
