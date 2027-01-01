import {ExternalLink} from "lucide-react";
import Link from "next/link";
import {accountSecondaryButtonClass} from "./account-fields";
import {publicProjectPath} from "@/lib/public-project-publication";
import type {PublishedBookCard} from "@/lib/published-book-contract";

/** A reviewed book by the project's owner (AUS-284). A plain, untagged link: no price, stock or earnings.
 * In the list, `project` adds the way back to the project it came from. */
export function PublicBook({book,project=false}:{book:PublishedBookCard;project?:boolean}){
 const path=project?publicProjectPath(book.publicId):null;
 return <section aria-label={`Book: ${book.title}`} className="grid min-w-0 content-start gap-2 rounded-2xl bg-md-surface-container p-4">
  <div className="min-w-0"><h2 className="text-base font-semibold wrap-anywhere"><bdi>{book.title}</bdi></h2><p className="text-sm text-fg-secondary wrap-anywhere"><bdi>{book.authorName}</bdi></p></div>
  {book.blurb&&<p dir="auto" className="text-sm leading-relaxed wrap-anywhere">{book.blurb}</p>}
  <div className="flex min-w-0 flex-wrap items-center gap-2">
   <a href={book.url} target="_blank" rel="noopener noreferrer nofollow ugc" referrerPolicy="no-referrer" className={accountSecondaryButtonClass+" w-fit max-w-full"}>Get the book on Amazon<span className="sr-only">: {book.title} (opens in a new tab)</span><ExternalLink aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0"/></a>
   {path&&<Link prefetch={false} href={path} className="inline-flex min-h-11 items-center px-2 text-sm text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">View project<span className="sr-only">: {book.title}</span></Link>}
  </div>
 </section>;
}
