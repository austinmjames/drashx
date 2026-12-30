import Image from "next/image";
import {BookOpen, SquarePen, UsersRound, BookOpenCheck, ArrowRight} from "lucide-react";
import Link from "next/link";
import {accountSecondaryButtonClass} from "./account-fields";
import {DisclosureSummary} from "./disclosure-summary";
import {MarketingStudyBook} from "./marketing-study-book";

const ASSETS="/marketing/dxt-genesis";

export function MarketingHeroPhoto(){
  return <figure className="relative min-w-0 overflow-hidden rounded-[1.5rem] bg-md-surface-container shadow-sm sm:rounded-[2rem]">
    {/* Pre-sized static WebP variants avoid an image-optimization function invocation. Native srcset lets the browser select by layout and pixel density. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={ASSETS+"/hero.webp"} srcSet={`${ASSETS}/hero-480.webp 480w, ${ASSETS}/hero-768.webp 768w, ${ASSETS}/hero-1080.webp 1080w, ${ASSETS}/hero.webp 1440w`}
      alt="A reader studying a printed book and writing at a laptop in a sunlit home study" width={1440} height={960}
      sizes="(min-width: 1152px) 557px, (min-width: 1024px) calc(53.49vw - 60px), (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)"
      loading="eager" fetchPriority="high" decoding="async" className="block aspect-[16/9] h-auto w-full object-cover object-center sm:aspect-[3/2]"/>
  </figure>;
}

const steps = [
  {Icon:BookOpen,title:"Study",description:"Read Scripture in its original languages and available translations."},
  {Icon:SquarePen,title:"Write",description:"Turn verse-linked notes, articles and translation work into a manuscript."},
  {Icon:UsersRound,title:"Collaborate",description:"Share a project, invite reviewers and discuss the text together."},
  {Icon:BookOpenCheck,title:"Print",description:"Create a book with Scripture, commentary, footnotes and credits."},
];

function Phone(){
  return <figure className="relative flex flex-col items-center justify-center">
    <div className="relative w-full max-w-[13.5rem] rounded-[2.05rem] border border-white/45 bg-[#222325] p-[7px] shadow-[0_20px_35px_-14px_rgba(0,0,0,.56),inset_0_0_0_1px_#45464b] sm:max-w-[15rem]">
      <div className="absolute -left-[3px] top-[20%] h-8 w-[3px] rounded-l bg-[#44464a]" aria-hidden="true"/>
      <div className="absolute -right-[3px] top-[27%] h-10 w-[3px] rounded-r bg-[#44464a]" aria-hidden="true"/>
      <div className="overflow-hidden rounded-[1.55rem] bg-white">
        <Image unoptimized src={ASSETS+"/study-phone.webp"} width={188} height={400} alt="Actual DrashX mobile reader showing Genesis in Hebrew and English with verse-linked notes" className="block h-auto w-full" />
      </div>
    </div>
  </figure>;
}
function Laptop(){
  return <figure className="relative mx-auto w-full max-w-[39rem]">
    <div className="relative mx-[4%] rounded-t-[1.15rem] rounded-b-[0.35rem] border border-[#383a3d] bg-[#242527] px-[2.5%] pb-[2.7%] pt-[2.8%] shadow-[0_16px_35px_-16px_rgba(0,0,0,.5)]">
      <span className="absolute left-1/2 top-[4px] size-[4px] -translate-x-1/2 rounded-full bg-[#585b63]" aria-hidden="true"/>
      <div className="overflow-hidden rounded-[0.35rem] bg-white">
        <Image unoptimized src={ASSETS+"/collaboration.webp"} width={581} height={383} alt="Actual DrashX desktop editor showing verse commentary and a sample reviewer discussion alongside Genesis" className="block h-auto w-full"/>
      </div>
      <div className="absolute bottom-[2px] left-1/2 h-[2px] w-[8%] -translate-x-1/2 rounded-full bg-[#5d6065]" aria-hidden="true"/>
    </div>
    <div className="relative h-[1.1rem] w-full rounded-b-[45%] rounded-t-[0.2rem] bg-gradient-to-b from-[#c1c3c7] via-[#979ba0] to-[#4d5057] shadow-[0_26px_30px_-8px_rgba(0,0,0,.5)]" aria-hidden="true">
      <div className="absolute left-[42%] top-0 h-[38%] w-[16%] rounded-b-md bg-[#72767b]"/>
    </div>
  </figure>;
}

export function MarketingWorkflow(){
  return <section className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-8 sm:pb-20" aria-labelledby="workflow-title">
    <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-12">
      <p className="text-xs font-semibold uppercase tracking-[.2em] text-fg-secondary">From first note to finished book</p>
      <h2 id="workflow-title" className="mt-3 font-display text-balance text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Make Scripture study into something you can share.</h2>
    </div>
    <ol className="mb-10 grid grid-cols-2 gap-2 sm:mb-14 sm:gap-4 lg:grid-cols-4">
      {steps.map(({Icon,title,description},i)=><li key={title} className="min-w-0 border-t border-border-subtle p-4 sm:p-5">
        <div className="flex items-center justify-between"><Icon className="size-5 text-fg-primary" aria-hidden="true"/><span className="text-xs font-semibold text-fg-secondary">0{i+1}</span></div>
        <h3 className="mt-4 text-lg font-semibold wrap-anywhere">{title}</h3><p className="mt-1 text-sm leading-6 wrap-anywhere text-fg-secondary">{description}</p>
      </li>)}
    </ol>
    <div className="grid items-center gap-7 border-t border-border-subtle px-2 py-9 sm:px-6 sm:py-12 lg:grid-cols-[1fr_1fr] lg:gap-16">
      <div className="min-w-0 max-w-[26rem]">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-fg-secondary">01 / Study &amp; write</p>
        <h3 className="mt-3 font-display text-balance text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Inspiration doesn&apos;t wait for your desk.</h3>
        <p className="mt-4 text-base leading-7 text-fg-secondary">Read in Hebrew and English, capture what you notice, and return to the same verse when you&apos;re ready to write. Your study goes where you go.</p>
      </div>
      <div className="px-5 py-7 sm:py-9"><Phone/></div>
    </div>
    <div className="mt-5 grid items-center gap-7 border-t border-border-subtle px-2 py-9 sm:px-6 sm:py-12 lg:grid-cols-[1.65fr_1fr] lg:gap-12">
      <div className="min-w-0 lg:order-2">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-fg-secondary">02 / Collaborate</p>
        <h3 className="mt-3 font-display text-balance text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Good work gets better together.</h3>
        <p className="mt-4 text-base leading-7 text-fg-secondary">Invite readers, editors and reviewers. Ask questions, share interpretations, and resolve feedback right beside the passage.</p>
      </div>
      <div className="min-w-0 px-3 py-7 sm:px-6 sm:py-10 lg:order-1"><Laptop/></div>
    </div>
    <div className="mt-8 flex justify-center"><Link href="/features" prefetch={false} className={accountSecondaryButtonClass}>View all features <ArrowRight aria-hidden="true" className="size-4 shrink-0"/></Link></div>
  </section>;
}

/** Show the real, no-signup proof of output before the feature explanations. */
export function MarketingBookSample(){
 return <section id="book-preview" className="mx-auto w-full max-w-6xl scroll-mt-24 border-t border-border-subtle px-4 py-8 sm:px-8 sm:py-12" aria-labelledby="book-preview-title">
  <div className="mx-auto mb-3 max-w-[37rem] px-2 text-center sm:mb-6">
   <h2 id="book-preview-title" className="font-display text-balance text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">See what your notes can become.</h2>
   <p className="mt-3 text-base leading-7 text-fg-secondary">Explore this sample study edition of Job. Turn the pages to see Scripture, commentary, footnotes, maps and timelines in a finished book layout.</p>
  </div>
  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-center lg:gap-5">
   <div className="min-w-0 lg:self-center"><details className="lg:hidden min-w-0 rounded-2xl border border-border-subtle px-3"><DisclosureSummary>See the original sample note</DisclosureSummary><SampleNote/></details><div className="hidden lg:block rounded-2xl border border-border-subtle p-4"><SampleNote/></div></div>
   <MarketingStudyBook/>
  </div>
 </section>;
}

function SampleNote(){return <div className="grid min-w-0 gap-2 py-2 text-sm leading-relaxed wrap-anywhere">
 <p className="font-medium text-fg-secondary">From a verse-linked note · Job 25:1</p>
 <p className="font-semibold">Collapse of Cycle 3</p>
 <p>Bildad&apos;s third speech shrinks to just six short verses&mdash;and Zophar never speaks at all! The crumbling poetic structure mirrors the intellectual exhaustion of the friends&apos; formula.</p>
 <p className="text-xs text-fg-secondary">Excerpt from the sample commentary printed in the Job 25–26 spread.</p>
 </div>;}
