import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import {ActiveProjectResearchLinks} from "@/app/components/project-research-links";
import type {Metadata} from "next";
import {Suspense} from "react";
import {loadDailyVerseReligion} from "@/lib/daily-verse-preference";
import Link from "next/link";
import {ChevronRight,Columns2,Download,GitCompareArrows,Hash,Map,MapPin,Tags,WholeWord} from "lucide-react";
import {DailyVerseResourceRow} from "./daily-verse-resource";
import {PageHeader} from "@/app/components/page-header";

export const metadata: Metadata = noindexPublicMetadata("Research resources · DrashX", "Explore reference tools, word study, maps, timelines and Scripture research.", "/research/resources");
const groups=[
 {title:"Study tools",items:[
  {href:"/research/panels",label:"Two passages",detail:"Read them side by side",Icon:Columns2},
  {href:"/research/passages",label:"Related passages",detail:"Cross-references and parallels",Icon:GitCompareArrows},
  {href:"/research/topics",label:"Topics",detail:"Verses by subject",Icon:Tags},
  {href:"/research/people-places",label:"People & places",detail:"Names, spellings and verses",Icon:MapPin},
  {href:"/research/maps-timelines",label:"Maps & timelines",detail:"Locations and dates",Icon:Map},
  {href:"/search/concordance",label:"Strong’s concordance",detail:"Hebrew and Greek by number",Icon:Hash},
  // Shown only once the word search migration is applied and turned on.
  ...(process.env.DRASHX_WORD_SEARCH_ENABLED==="1"?[{href:"/research/words",label:"Word search",detail:"By root, spelling and grammar",Icon:WholeWord}]:[]),
 ]},
 {title:"Reading tools",items:[
  {href:"/offline/index.html",label:"Offline reading",detail:"Save Scripture to this device",Icon:Download},
 ]},
];
const row="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
async function DailyVerseResource(){
 // Keep the server-authorized personalized row absent through hydration;
 // the static offline row and list geometry remain available immediately.
 return <DailyVerseResourceRow eligible={!!await loadDailyVerseReligion()}/>;
}
export default function ResourcesPage(){
 return <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
  <PageHeader title="Resources" back={{href:"/library",label:"Back to Library"}}/>
  <Suspense fallback={null}><ActiveProjectResearchLinks/></Suspense>
  {groups.map(group=><section key={group.title} aria-label={group.title} className="grid min-w-0 gap-2">
   <h2 className="text-sm font-medium text-fg-secondary">{group.title}</h2>
   <ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
    {group.items.map(({href,label,detail,Icon})=>{const contents=<>
     <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
     <span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">{label}</span><span className="text-xs text-fg-secondary">{detail}</span></span>
     <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </>;return <li key={href}>{href.startsWith("/offline/")?<a href={href} className={row}>{contents}</a>:<Link href={href} prefetch={false} className={row}>{contents}</Link>}</li>})}
    {group.title==="Reading tools"&&<Suspense fallback={null}><DailyVerseResource/></Suspense>}
   </ul>
  </section>)}
 </main>
}
