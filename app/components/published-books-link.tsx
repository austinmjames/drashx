import {Book} from "lucide-react";
import Link from "next/link";
import {readPublishedBooks} from "@/lib/published-books-server";
import {footerLinkClass} from "./site-footer";

/** In the footer only while the page has enough reviewed books to open. */
export async function PublishedBooksLink(){
 return await readPublishedBooks()?<Link href="/published" prefetch={false} className={footerLinkClass}><Book aria-hidden="true" className="size-4 shrink-0"/><span className="min-w-0 wrap-anywhere">Published books</span></Link>:null;
}
