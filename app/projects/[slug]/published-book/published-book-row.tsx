import {Book,ChevronRight} from "lucide-react";
import Link from "next/link";
import {readMyPublishedBook} from "@/lib/published-books-server";

/** Shown to the project owner while listings are open, or while there is one left to remove. */
export async function PublishedBookRow({projectId,slug}:{projectId:number;slug:string}){
 const state=await readMyPublishedBook(projectId);
 if(!state||!state.enabled&&!state.url)return null;
 return <Link href={`/projects/${encodeURIComponent(slug)}/published-book`} className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl bg-md-surface-container px-4 py-3 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Book aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0"/><span className="min-w-0 flex-1 wrap-anywhere">Published book</span><ChevronRight aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></Link>;
}
