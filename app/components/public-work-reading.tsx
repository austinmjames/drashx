import { FootnoteText } from "@/app/components/footnote-text";
import type { WorkSnapshot } from "@/lib/public-work-publication";
export function WorkReading({work,preview=false}:{work:WorkSnapshot;preview?:boolean}){
 const Heading=preview?"h3":"h1";
 return <div className="grid min-w-0 gap-4"><header><p className="text-sm text-fg-secondary">{work.reference}</p><Heading dir="auto" className="text-2xl font-semibold wrap-anywhere">{work.title}</Heading>{work.byline&&<p dir="auto" className="text-sm text-fg-secondary">By {work.byline}</p>}</header>
 <p dir="auto" className="whitespace-pre-wrap break-words leading-7">{work.body}</p>
 {work.footnotes.length>0&&<section className="grid gap-2 border-t border-border-subtle pt-3"><h2 className="font-semibold">Footnotes</h2><ol className="grid gap-2">{work.footnotes.map((note,index)=><li key={index} dir="auto" className="whitespace-pre-wrap break-words text-sm"><span className="font-medium">{note.number}. </span><FootnoteText body={note.body}/></li>)}</ol></section>}</div>;
}
