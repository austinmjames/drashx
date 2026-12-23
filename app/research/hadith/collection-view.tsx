import {Suspense} from "react";
import {connection} from "next/server";
import Link from "next/link";
import {ChevronLeft,ChevronRight,BookOpen,Search} from "lucide-react";
import {hadeethEncTitle,hadithSearch,hadeethEncAvailable} from "@/lib/hadeethenc-catalog";
import {InformationPageHeading} from "@/app/components/information-page-heading";
import Loading from "./loading";
const base="/research/hadith";
const row="flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
function href(category:string|null,q:string,page=1){const params=new URLSearchParams();if(category)params.set("category",category);if(q)params.set("q",q);if(page>1)params.set("page",String(page));return base+(params.size?"?"+params.toString():"");}
type Props={searchParams:Promise<{category?:string|string[];q?:string|string[];page?:string|string[]}>};
async function Content({searchParams}:Props){
 await connection();
 const {category,q,page}=await searchParams;
 const chosen=typeof category==="string"?category:null,query=typeof q==="string"?q:"",n=typeof page==="string"&&/^[1-9]\d{0,4}$/.test(page)?Number(page):1;
 const result=hadeethEncAvailable()?hadithSearch(query,chosen,n):null;
 if(!result)return <main className="mx-auto grid max-w-3xl gap-3 p-4"><InformationPageHeading title={hadeethEncTitle} icon={<BookOpen/>} back={{href:"/browse",label:"Back to texts"}}/><p role="status">This collection is not available right now.</p></main>;
 return <main className="mx-auto grid w-full min-w-0 max-w-4xl gap-4 px-4 py-5 sm:px-6"><InformationPageHeading title={hadeethEncTitle} icon={<BookOpen/>} back={{href:"/browse",label:"Back to texts"}}><p className="text-sm text-fg-secondary">HadeethEnc.com · Curated Arabic and English hadith reference, not a complete edition of Sahih al-Bukhari or Sahih Muslim. Free to read; source text is read-only.</p></InformationPageHeading>
 <form method="get" className="flex min-w-0 items-center gap-2">{chosen&&<input type="hidden" name="category" value={chosen}/>}<label className="sr-only" htmlFor="hadith-search">Search hadith titles or source ID</label><input id="hadith-search" className="min-h-12 min-w-0 flex-1 rounded-full border border-border-control bg-canvas px-4" name="q" defaultValue={query} maxLength={120} placeholder="Search titles or source ID"/><button className="grid size-12 shrink-0 place-content-center rounded-full bg-md-primary text-md-on-primary focus-visible:outline-2" aria-label="Search"><Search className="size-5"/></button></form>
 {result.selected&&<Link className={row+" w-fit"} href={href(result.parent,query)}><ChevronLeft className="size-5 shrink-0" aria-hidden/>All {result.parent?"parent categories":"categories"}</Link>}
 {result.children.length>0&&<section className="grid gap-2"><h2 className="text-lg font-semibold">{result.selected?.english??"Categories"}</h2><ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{result.children.map(c=><li key={c.id}><Link className={row} href={href(c.id,query)}><span className="min-w-0 flex-1 wrap-anywhere">{c.english??<span lang="ar" dir="rtl">{c.title}</span>}{c.english&&<span className="ml-2 text-xs text-fg-secondary" lang="ar" dir="rtl">{c.title}</span>}</span><ChevronRight className="size-4 shrink-0" aria-hidden/></Link></li>)}</ul></section>}
 <section className="grid gap-2"><h2 className="text-lg font-semibold">Hadiths · {result.total}</h2>{!result.items.length&&<p className="text-sm text-fg-secondary">No matching titles.</p>}<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{result.items.map(item=><li key={item.id}><Link className={row} href={base+"/"+item.id}><span className="grid flex-1 min-w-0 gap-1 wrap-anywhere"><span dir={item.en?"ltr":"rtl"} lang={item.en?"en":"ar"}>{item.en??item.ar}</span><span className="text-xs text-fg-secondary">Source ID {item.id}{!item.en?" · AR only":""}</span></span><ChevronRight aria-hidden className="size-4 shrink-0"/></Link></li>)}</ul>
 <nav aria-label="Hadith result pages" className="flex items-center justify-between gap-2">{n>1?<Link className={row} href={href(chosen,query,n-1)}>Previous</Link>:<span/>}<span className="text-sm text-fg-secondary">Page {n}</span>{result.more?<Link className={row} href={href(chosen,query,n+1)}>Next</Link>:<span/>}</nav></section>
 <p className="text-xs text-fg-secondary">Publisher: <a className="underline" href="https://hadeethenc.com/en/home" rel="noreferrer">HadeethEnc.com</a> · Arabic v1.8.0 · English v1.25.0. <a className="underline" href="https://hadeethenc.com/en/api-docs" rel="noreferrer">Use terms</a>.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<Loading/>}><Content {...props}/></Suspense>}
