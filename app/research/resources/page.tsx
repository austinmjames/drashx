import {ActiveProjectResearchLinks} from "@/app/components/project-research-links";
import type {Metadata} from "next";
import {Suspense} from "react";
import {loadDailyVerseReligion} from "@/lib/daily-verse-preference";
import Link from "next/link";
import {CalendarDays,ChevronRight,Download,Hash,LibraryBig,Map,MapPin} from "lucide-react";
import {InformationPageHeading} from "@/app/components/information-page-heading";

export const metadata:Metadata={title:"Research resources · DrashX",robots:{index:false,follow:false}};
const studyTools=[
  {href:"/research/people-places",label:"People & places",detail:"Find names, alternate spellings and linked Scripture references.",Icon:MapPin},
  {href:"/research/maps-timelines",label:"Maps & timelines",detail:"Explore possible locations and attributed historical dates.",Icon:Map},
  {href:"/search/concordance",label:"Strong’s concordance",detail:"Look up Hebrew and Greek occurrences.",Icon:Hash},
] as const;
const row="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
function ReadingTools({dailyVerse=false}:{dailyVerse?:boolean}){
 return <section aria-label="Reading tools" className="grid min-w-0 gap-2">
  <h2 className="text-sm font-medium text-fg-secondary">Reading tools</h2>
  <ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
   <li><a href="/offline/index.html" className={row}><Download aria-hidden="true" className="size-5 shrink-0 text-md-primary"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">Offline reading</span><span className="text-xs text-fg-secondary">Download public Scripture to this device.</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></a></li>
   {dailyVerse&&<li><Link href="/browse/verse-of-the-day" prefetch={false} className={row}><CalendarDays aria-hidden="true" className="size-5 shrink-0 text-md-primary"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">Verse of the day</span><span className="text-xs text-fg-secondary">Read and share a daily passage from your selected tradition.</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></Link></li>}
  </ul>
 </section>;
}
async function PersonalizedReadingTools(){
 return <ReadingTools dailyVerse={!!await loadDailyVerseReligion()}/>;
}
export default function ResourcesPage(){
 return <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
  <InformationPageHeading title="Resources" icon={<LibraryBig/>} back={{href:"/browse",label:"Back to texts"}}>
   <p className="text-sm text-fg-secondary">Explore public reference tools without switching projects. Choose Resources in the main search to find a specific item.</p>
  </InformationPageHeading>
  <Suspense fallback={null}><ActiveProjectResearchLinks/></Suspense>
  <section aria-label="Study tools" className="grid min-w-0 gap-2">
   <h2 className="text-sm font-medium text-fg-secondary">Study tools</h2>
   <ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
    {studyTools.map(({href,label,detail,Icon})=><li key={href}><Link href={href} prefetch={false} className={row}>
     <Icon aria-hidden="true" className="size-5 shrink-0 text-md-primary"/>
     <span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">{label}</span><span className="text-xs text-fg-secondary">{detail}</span></span>
     <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </Link></li>)}
   </ul>
  </section>
  {/* Stream the whole personalized list, not a conditional <li> inside a static
      list. Partial prerendering can complete the nested list-item boundary
      before the corresponding HTML arrives, causing a hydration mismatch. */}
  <Suspense fallback={<ReadingTools/>}><PersonalizedReadingTools/></Suspense>
 </main>
}
