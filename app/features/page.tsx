import type {Metadata} from "next";
import {Suspense} from "react";
import Image from "next/image";
import Link from "next/link";
import {ArrowRight, BookOpen, BookOpenCheck, GitCompareArrows, MapPin, SquarePen, UsersRound} from "lucide-react";
import {accountButtonClass, accountSecondaryButtonClass} from "@/app/components/account-fields";
import {publicMetadata} from "@/lib/public-page-metadata";
import {currentUser} from "@/lib/supabase/server";
import {Skeleton} from "@/app/components/skeleton";

const description = "Explore DrashX features for Scripture study, original-language research, collaborative writing, customizable maps and timelines, and print-ready books.";
export const metadata: Metadata = publicMetadata("All features | DrashX", description, "/features");

const groups = [
  {id:"study",title:"Study & research",intro:"Go deeper into the texts, the languages, the people and the history behind them.",Icon:BookOpen,features:[
    {title:"Scripture library",body:"Read the Hebrew Bible, New Testament, Book of Mormon and Quran. Compare original texts with available translations, including DXT 2026 where offered.",href:"/browse",link:"Browse Scripture"},
    {title:"Flexible reader",body:"Switch editions, languages, text sizes, themes and reading layouts without losing your place.",href:"/read/genesis/1",link:"Open the reader"},
    {title:"Search across Scripture",body:"Jump straight to a reference or find passages by a word or phrase.",href:"/browse",link:"Find a passage"},
    {title:"Hebrew & Greek word study",body:"Explore original-language words, interlinear glosses, transliterations, grammar and short definitions where data is available.",href:"/read/genesis/1",link:"Try word study"},
    {title:"Strong’s concordance",body:"Look up Hebrew and Greek entries using Strong’s numbers.",href:"/search/concordance",link:"Open concordance"},
    {title:"Two passages side by side",body:"Compare passages together without losing your place.",href:"/research/panels",link:"Compare passages"},
    {title:"Related passages & parallels",body:"Follow quotations, cross-references and parallel accounts.",href:"/research/passages",link:"Find connections"},
    {title:"Topics",body:"Discover passages grouped by subject.",href:"/research/topics",link:"Explore topics"},
    {title:"People & places",body:"Look up names, spellings, locations and related Scripture passages.",href:"/research/people-places",link:"Browse the reference library"},
    {title:"Offline reading",body:"Save available Scripture to your device for reading without a connection.",href:"/offline/index.html",link:"Open offline library"},
  ]},
  {id:"write",title:"Write & translate",intro:"Build a manuscript from your own research, one passage at a time.",Icon:SquarePen,features:[
    {title:"Verse-linked commentary",body:"Write notes alongside the passage. Choose styles, add references and arrange multiple notes in the order you want."},
    {title:"Articles & introductions",body:"Write longer studies for a project, book, chapter or Torah portion. Add headings, lists, references and footnotes."},
    {title:"Your own Bible translation",body:"Choose a supported starting translation, revise individual verses and name your edition. Keep original wording separate from your own."},
    {title:"Name & reuse translations",body:"Give your custom translation a name, abbreviation and edition year. Project owners can start another project from eligible custom translations they own."},
    {title:"Find & replace",body:"Preview changes across eligible project text before replacing words, with undo for supported changes."},
    {title:"Translation memory",body:"See matching wording from earlier verses in your project, then choose whether to use it in your draft."},
    {title:"Translation footnotes",body:"Explain wording and translation choices with notes connected to the text."},
    {title:"Project organization",body:"Switch between projects, manage covered books and see progress. Optional reader markers show verses with saved commentary or translation edits."},
  ]},
  {id:"collaborate",title:"Collaborate & share",intro:"Work together while keeping control of your manuscript.",Icon:UsersRound,features:[
    {title:"Projects & invitations",body:"Invite coauthors, consultants and readers to work on the same project. Choose who can view, comment or edit."},
    {title:"Discussion & review",body:"Reply to notes, mention collaborators, resolve discussions and return to the passages that need attention."},
    {title:"Notifications",body:"See replies, mentions and project updates in one place and return to the relevant conversation."},
    {title:"Public profiles & projects",body:"Create an avatar, choose your profile privacy and share approved public project details."},
    {title:"Follow & discover",body:"Follow public projects and people, discover new work and share profile or project links."},
    {title:"Project updates",body:"Share progress with followers and discuss updates on public projects."},
  ]},
  {id:"print",title:"Print & publish",intro:"Turn your work into something you can share, distribute or print.",Icon:BookOpenCheck,features:[
    {title:"Book-ready PDF export",body:"Choose books and chapters, layout, trim size and margins. Preview the pages before downloading your own manuscript."},
    {title:"Facing-language Study Edition",body:"Put the source text and translation on facing pages, with commentary and footnotes below."},
    {title:"Book layout & design",body:"Arrange articles, introductions, commentary styles and notes for the finished book."},
    {title:"Publication credits",body:"Choose how contributors are credited in your book."},
    {title:"Maps & timeline appendices",body:"Include saved research maps and timelines in a project's book export."},
    {title:"Digital manuscript formats",body:"Export manuscripts as Word or EPUB, or exchange supported translation text as USFM and USX."},
  ]},
] as const;

const shell = "mx-auto w-full max-w-6xl px-4 sm:px-8";
type Feature = {title:string;body:string;href?:string;link?:string};

function FeatureList({features}:{features:readonly Feature[]}) {
  return <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
    {features.map(feature=><li key={feature.title} className="min-w-0 border-t border-border-subtle py-5">
      <h3 className="text-lg font-semibold tracking-tight">{feature.title}</h3>
      <p className="mt-1 text-sm leading-6 text-fg-secondary">{feature.body}</p>
      {feature.href&&feature.link&&<Link className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring" href={feature.href} prefetch={false}>{feature.link}<ArrowRight className="size-4 shrink-0" aria-hidden="true"/></Link>}
    </li>)}
  </ul>;
}

function ResearchExamples() {
  const examples=[
    {title:"Customizable maps",body:"Explore places, zoom into geographic detail, choose terrain and label layers, and add locations to your own project. Include your finished map in your book's research appendix.",
      src:"/marketing/features/maps.png",width:1201,height:722,alt:"DrashX map interface showing a world map, clustered locations, map controls and a searchable list of places including Jerusalem and Jericho.",href:"/research/maps",link:"Explore maps"},
    {title:"Interactive timelines",body:"Search history by event or date, expand an event to read its details and sources, and select entries for your own project timeline. Include it in your book when you're ready.",
      src:"/marketing/features/timeline.png",width:1024,height:464,alt:"DrashX chronological timeline with dates at left, circular event icons, brief descriptions, tradition qualifications and add or expand controls.",href:"/research/timeline",link:"Explore timelines"},
  ] as const;
  return <div className="mt-8 grid gap-7 lg:grid-cols-2">
    {examples.map(example=><article key={example.title} className="min-w-0 overflow-hidden rounded-3xl border border-border-subtle bg-surface">
      <div className="flex aspect-[16/10] min-w-0 items-center justify-center overflow-hidden bg-md-surface-container p-2 sm:p-4">
        <Image unoptimized src={example.src} alt={example.alt} width={example.width} height={example.height} className="h-auto max-h-full w-full object-contain" loading="lazy"/>
      </div>
      <div className="p-5 sm:p-6"><div className="flex items-center gap-2">{example.title==="Customizable maps"?<MapPin className="size-5" aria-hidden="true"/>:<GitCompareArrows className="size-5" aria-hidden="true"/>}<h3 className="text-xl font-semibold">{example.title}</h3></div>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">{example.body}</p>
        <Link href={example.href} prefetch={false} className={`${accountSecondaryButtonClass} mt-4`}>{example.link}<ArrowRight aria-hidden="true" className="size-4"/></Link>
      </div>
    </article>)}
  </div>;
}

function WriteExample() {
  return <div className="mt-8 grid items-center gap-7 rounded-3xl border border-border-subtle bg-surface p-4 sm:p-7 lg:grid-cols-2">
    <Image unoptimized src="/marketing/dxt-genesis/collaboration.webp" alt="Actual DrashX editor with Genesis, original Hebrew and English, project commentary and a sample discussion." width={581} height={383} loading="lazy" className="h-auto w-full rounded-xl border border-border-subtle"/>
    <div><h3 className="text-xl font-semibold">Your text and your work, together.</h3><p className="mt-2 text-sm leading-6 text-fg-secondary">Read a passage, add your own commentary, revise a supported translation and discuss your research beside the source.</p>
      <Link href="/for/authors" prefetch={false} className={`${accountSecondaryButtonClass} mt-4`}>Explore writing tools<ArrowRight aria-hidden="true" className="size-4"/></Link></div>
  </div>;
}

function PrintExample() {
  return <div className="mt-8 grid items-center gap-7 rounded-3xl border border-border-subtle bg-surface p-4 sm:p-7 lg:grid-cols-[1.2fr_1fr]">
    <div className="grid grid-cols-2 overflow-hidden rounded-md border border-border-subtle bg-white shadow-sm" aria-label="Sample facing pages from the Genesis Study Edition">
      <Image unoptimized src="/marketing/dxt-genesis/pages/056.webp" alt="English page of the Abraham Genesis Study Edition sample, with verses and commentary." width={700} height={1000} loading="lazy" className="h-auto w-full"/>
      <Image unoptimized src="/marketing/dxt-genesis/pages/057.webp" alt="Facing Hebrew page of the same Genesis Study Edition sample." width={700} height={1000} loading="lazy" className="h-auto w-full"/>
    </div>
    <div><h3 className="text-xl font-semibold">See the finished book.</h3><p className="mt-2 text-sm leading-6 text-fg-secondary">A sample of facing Scripture pages, continuous verses, commentary and alphabetic footnotes.</p>
      <Link href="/#book-preview" prefetch={false} className={`${accountSecondaryButtonClass} mt-4`}>Open the interactive book<ArrowRight aria-hidden="true" className="size-4"/></Link>
      <p className="mt-3 text-xs leading-5 text-fg-secondary">DXT 2026 · Hebrew: <a className="underline" href="https://github.com/openscriptures/morphhb">Open Scriptures Hebrew Bible</a> (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), adapted for continuous reading. Sample commentary is draft editorial material.</p>
    </div>
  </div>;
}

async function StartFeatureProject() {
  const {user}=await currentUser();
  return <Link href={user?"/projects/new":"/register?next=%2Fprojects%2Fnew"} prefetch={false} className={accountButtonClass}>Start a project<ArrowRight aria-hidden="true" className="size-4"/></Link>;
}
function ProjectAction(){
  return <Suspense fallback={<Skeleton className="h-11 w-36 rounded-full"/>}><StartFeatureProject/></Suspense>;
}

export default function FeaturesPage(){
  return <main id="main" className="flex w-full flex-1 flex-col bg-canvas text-fg-primary">
    <section className={`${shell} py-12 sm:py-16 lg:py-20`} aria-labelledby="features-title">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-fg-secondary">The DrashX workspace</p>
        <h1 id="features-title" className="mt-3 font-display text-balance text-4xl font-semibold tracking-[-.04em] sm:text-5xl">Everything you need to go from study to finished book.</h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty leading-7 text-fg-secondary">Explore the tools for Scripture study, research, writing, collaboration and creating a manuscript of your own.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <ProjectAction/>
          <Link href="/browse" className={accountSecondaryButtonClass}>Explore Scripture</Link>
        </div>
      </div>
      <nav aria-label="Feature categories" className="mt-10 flex flex-wrap justify-center gap-2">
        {groups.map(({id,title,Icon})=><a key={id} href={`#${id}`} className={accountSecondaryButtonClass}><Icon aria-hidden="true" className="size-4"/>{title}</a>)}
      </nav>
    </section>
    {groups.map(({id,title,intro,Icon,features})=><section key={id} id={id} aria-labelledby={`${id}-title`} className={`${shell} scroll-mt-24 pb-12 sm:pb-16`}>
      <div className="mb-6 flex min-w-0 items-start gap-3 border-b border-border-subtle pb-4">
        <Icon aria-hidden="true" className="mt-1 size-7 shrink-0"/>
        <div className="min-w-0"><h2 id={`${id}-title`} className="font-display text-3xl font-semibold tracking-[-.03em]">{title}</h2><p className="mt-2 max-w-2xl leading-6 text-fg-secondary">{intro}</p></div>
      </div>
      <FeatureList features={features}/>
      {id==="study"?<ResearchExamples/>:id==="write"?<WriteExample/>:id==="print"?<PrintExample/>:null}
    </section>)}
    <section className={`${shell} pb-14 text-center sm:pb-20`}>
      <h2 className="font-display text-3xl font-semibold tracking-[-.03em]">Start with a verse. Make it yours.</h2>
      <p className="mt-3 text-fg-secondary">Read without an account or create a free project to start writing.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2"><ProjectAction/><Link href="/help/user-guide" className={accountSecondaryButtonClass}>User Guide</Link></div>
      <p className="mt-4 text-xs text-fg-secondary">Availability varies by text and project permissions. DrashX Pro is coming later.</p>
    </section>
  </main>;
}
