import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { publicWorkPath,type WorkSummary } from "@/lib/public-work-publication";
export function PublicWorkList({works,compact=false,title="Published commentary and articles"}:{works:WorkSummary[];compact?:boolean;title?:string}){
 if(!works.length)return null;
 const list=<ul className="grid gap-2">{works.map(work=><li key={work.id}><Link className="block rounded-xl px-2 py-2 hover:bg-md-surface-high focus-visible:outline-2" href={publicWorkPath(work.id)}><span dir="auto" className="block font-medium wrap-anywhere">{work.title}</span><span className="text-sm text-fg-secondary">{work.reference}{work.byline?" · "+work.byline:""}</span></Link></li>)}</ul>;
 if(compact)return <details className="group rounded-xl bg-md-surface-container px-3 mb-1"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">Published commentary and articles ({works.length})<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180"/></summary><div className="max-h-[40vh] overflow-auto pb-2">{list}</div></details>;
 return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">{title}</h2>{list}</section>;
}
