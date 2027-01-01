import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata } from "@/lib/public-page-metadata";
import {ActiveProjectResearchLinks} from "@/app/components/project-research-links";
import type {Metadata} from "next";
import {Suspense} from "react";
import Link from "next/link";
import {Bookmark,CalendarRange,ChevronRight,Columns2,Columns3,Download,GitCompareArrows,Hash,Lock,Map,MapPin,Scale,Tags,WholeWord} from "lucide-react";
import {PageHeader} from "@/app/components/page-header";
import {semanticIcons} from "@/app/components/semantic-icons";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import {currentUser} from "@/lib/supabase/server";
import {personalMarksEnabled,personalMarksAvailable} from "@/lib/personal-reading-marks-server";

export const metadata: Metadata = publicMetadata("Scripture research tools · DrashX", "Browse sacred books, word study, maps, timelines and other Scripture research tools.", "/research/resources");
const groups=[
 {title:"Study tools",items:[
  {href:"/browse",label:"Books",detail:"Scripture and other texts",Icon:semanticIcons.books},
  {href:"/research/panels",label:"Two passages",detail:"Read them side by side",Icon:Columns2},
  {href:"/research/translations",label:"Compare translations",detail:"Up to four, verse by verse",Icon:Columns3},
  {href:"/research/passages",label:"Related passages",detail:"Cross-references and parallels",Icon:GitCompareArrows},
  {href:"/research/topics",label:"Topics",detail:"Verses by subject",Icon:Tags},
  {href:"/research/people-places",label:"Encyclopedia",detail:"People, places, objects and events",Icon:MapPin},
  {href:"/research/maps",label:"Maps",detail:"Explore historical places",Icon:Map},
  {href:"/research/timeline",label:"Timeline",detail:"Explore historical events",Icon:CalendarRange},
  {href:"/research/measures",label:"Weights, money and calendar",detail:"What ancient units, coins and months mean",Icon:Scale},
  {href:"/search/concordance",label:"Strong’s concordance",detail:"Hebrew and Greek by number",Icon:Hash},
  // Shown only once the word search migration is applied and turned on.
  ...(process.env.DRASHX_WORD_SEARCH_ENABLED==="1"?[{href:"/research/words",label:"Word search",detail:"By root, spelling and grammar",Icon:WholeWord}]:[]),
 ]},
 {title:"Reading tools",items:[
  {href:"/offline/index.html",label:"Offline reading",detail:"Save Scripture to this device",Icon:Download},
 ]},
];
const row="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
async function PrivateNotebooksRow(){
 const {user}=await currentUser();
 if(!user)return null;
 return <li><GuardedWorkspaceLink href="/account/notebooks" prefetch={false} className={row}><Lock aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">Private notebooks</span><span className="text-xs text-fg-secondary">Research notes only you can access</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></GuardedWorkspaceLink></li>;
}
async function PrivateSavedPassagesRow(){
 if(!personalMarksEnabled())return null;
 const {user,supabase}=await currentUser();if(!user||user.is_anonymous||!await personalMarksAvailable(supabase))return null;
 return <li><Link href="/research/saved-passages" className={row} prefetch={false}><Bookmark aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">Saved passages</span><span className="text-xs text-fg-secondary">Private bookmarks and highlights</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></Link></li>;
}
export default function ResourcesPage(){
 return <main className={pageFrame()}>
  <PageHeader title="Resources"/>
  <Suspense fallback={null}><ActiveProjectResearchLinks/></Suspense>
  {groups.map(group=><section key={group.title} aria-label={group.title} className="grid min-w-0 gap-2">
   <h2 className="text-sm font-medium text-fg-secondary">{group.title}</h2>
   <ul aria-label={group.title} className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
    {group.items.map(({href,label,detail,Icon})=>{const contents=<>
     <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
     <span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">{label}</span><span className="text-xs text-fg-secondary">{detail}</span></span>
     <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </>;return <li key={href}>{href.startsWith("/offline/")?<a href={href} className={row}>{contents}</a>:href==="/browse"?<GuardedWorkspaceLink href={href} aria-label={label} prefetch={false} className={row}>{contents}</GuardedWorkspaceLink>:<Link href={href} prefetch={false} className={row}>{contents}</Link>}</li>})}
    {group.title==="Study tools"&&<Suspense fallback={null}><PrivateNotebooksRow/></Suspense>}
    {group.title==="Reading tools"&&<Suspense fallback={null}><PrivateSavedPassagesRow/></Suspense>}
   </ul>
  </section>)}
 </main>
}
