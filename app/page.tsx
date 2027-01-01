import { ArrowRight, ChevronDown, SquarePen, FolderPlus, LogIn } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {LandingReferralReminder} from "./components/landing-referral-reminder";
import { Suspense } from "react";
import {MarketingHeroPhoto, MarketingWorkflow, MarketingBookSample} from "./components/marketing-workflow";
import { HomeReviews } from "./components/public-reviews";
import { JsonLd } from "./components/json-ld";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";
import { NotConfigured } from "./components/not-configured";
import { Skeleton } from "./components/skeleton";
import { homeDescription, homeTitle, homeShareAlt, homeShareImage, organizationData, publicMetadata, websiteData } from "@/lib/public-seo";
import { currentProjectResume, currentReaderResumeHref } from "@/lib/project-resume";
import { supabaseEnv } from "@/lib/supabase/env";
import { publicBooks } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export const metadata = publicMetadata(homeTitle, homeDescription, "/", homeShareImage, homeShareAlt);

const availableWorks = new Set(publicBooks().filter(book => book.chapters.length > 0).map(book => book.work));
const faiths = ["Judaism", "Christianity (including Catholic and Protestant traditions)",
  ...(availableWorks.has("book-of-mormon") ? ["Latter-day Saints"] : []),
  ...(availableWorks.has("quran") ? ["Islam"] : [])];
const faithList = new Intl.ListFormat("en", {style:"long", type:"conjunction"}).format(faiths);
const scriptureAvailability = `DrashX welcomes readers from ${faithList}. Explore the Hebrew Bible and New Testament in their original languages and English.`
  + (availableWorks.has("book-of-mormon") ? " Read historical English editions of the Book of Mormon." : "")
  + (availableWorks.has("quran") ? " Study the Quran in Arabic alongside English reference translations." : "");
const heroTitle = "Turn the notes in your margins into a book.";
const heroDescription = "Study Scripture, write commentary, work with others, and prepare your own book for print. All in one place.";

const faq = [
  { question:"What can I do with DrashX?", answer:"Study Scripture, capture your insights, write commentary, work with other readers and turn your research into a book. Everything stays together in one workspace." },
  { question:"What religions are supported?", answer:scriptureAvailability },
  { question:"What does free give me?", answer:"Read and search the library without an account. With a free account, you can start projects, write commentary, invite collaborators and export your work as a PDF. Reading, writing, access to your saved work, and editable Word (.docx) export stay free. When Pro launches, the Free print plan will include two PDF exports per month, one book size and a Created with DrashX credit page. There is no billing today; Pro is coming later." },
  { question:"Can I write a book with other people?", answer:"Yes! Invite coauthors, editors or reviewers. Decide who can view or edit your project, discuss passages together and keep your work private unless you choose to share it." },
  { question:"Can I make my own translation?", answer:"Yes. For supported Bible texts, choose a translation to start from and edit the wording as you study, with the original text beside you." },
  { question:"Can I turn my notes into a printed book?", answer:"Yes. On a computer or tablet, create a formatted PDF with Scripture, your commentary, footnotes and credits, ready to share or prepare for print." },
] as const;
const faqData = {
  "@context":"https://schema.org",
  "@type":"FAQPage",
  mainEntity:faq.map(({question,answer})=>({
    "@type":"Question",name:question,acceptedAnswer:{"@type":"Answer",text:answer},
  })),
};

const shell = "mx-auto w-full max-w-6xl px-4 sm:px-8";
const heroHeadingClass = "font-display text-balance wrap-anywhere text-[clamp(2.35rem,4.65vw,4rem)] leading-[1.03] font-semibold tracking-[-0.045em]";
const heroDescriptionClass = "mt-5 max-w-[34rem] text-pretty wrap-anywhere text-base leading-7 text-fg-secondary-elevated sm:text-lg sm:leading-8";

function MarketingHomeSkeleton() {
  return <main id="main" aria-busy="true" aria-label="Loading DrashX" data-home-skeleton className="dx-home flex w-full flex-1 flex-col bg-canvas">
    <section className="py-7 sm:py-12 lg:py-14" aria-hidden="true">
      <div className={`${shell} grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]`}>
        <div className="min-w-0 max-w-2xl">
          <div className={`relative ${heroHeadingClass}`}><span className="invisible">{heroTitle}</span><div className="absolute inset-0 flex flex-col justify-evenly gap-2"><Skeleton className="mx-auto h-[0.8em] w-[90%]" /><Skeleton className="mx-auto h-[0.8em] w-[64%]" /></div></div>
          <div className={`relative ${heroDescriptionClass}`}><span className="invisible">{heroDescription}</span><div className="absolute inset-0 flex flex-col justify-evenly gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="mx-auto h-4 w-4/5" /></div></div>
          <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3"><ProjectActionPlaceholder /><Skeleton className="h-12 w-[9.5rem] max-w-full rounded-full" /></div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><Skeleton className="h-11 w-36 max-w-full rounded-full" /><Skeleton className="h-11 w-44 max-w-full rounded-full" /></div>
        </div>
        <Skeleton className="aspect-[16/9] w-full rounded-[2rem] sm:aspect-[3/2]" />
      </div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <div className="mx-auto grid max-w-xl justify-items-center gap-3 py-5"><Skeleton className="h-9 w-4/5"/><Skeleton className="h-5 w-full"/><Skeleton className="h-5 w-3/4"/></div><Skeleton className="mx-auto aspect-[7/10] w-full max-w-[21rem] sm:aspect-[7/5] sm:max-w-[48rem]"/>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{Array.from({length:4},(_,index)=><div key={index} className="flex min-w-0 items-start gap-3 rounded-2xl border border-border-subtle p-4"><Skeleton className="mt-0.5 size-5 shrink-0"/><div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-6 w-20"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-3/4"/></div></div>)}</div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <Skeleton className="h-9 w-48 max-w-full" />
      <div className="mt-5 divide-y divide-border-subtle rounded-3xl border border-border-subtle p-2">{faq.map(({question})=><div key={question} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2 sm:px-5"><Skeleton className="h-4 w-2/3"/><Skeleton className="size-4 shrink-0"/></div>)}</div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <div className="grid min-w-0 grid-cols-1 gap-5 rounded-[1.75rem] border border-border-subtle p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="grid gap-2"><Skeleton className="h-9 w-52 max-w-full"/><Skeleton className="h-5 w-full max-w-lg"/><Skeleton className="h-5 w-3/4 max-w-sm"/></div>
        <div className="flex min-w-0 flex-wrap items-center gap-2"><ProjectActionPlaceholder/><Skeleton className="h-12 w-32 max-w-full rounded-full"/></div>
      </div>
    </section>
  </main>;
}

export default function Home() {
  return <Suspense fallback={<MarketingHomeSkeleton />}>
    <HomeEntry />
  </Suspense>;
}

async function HomeEntry() {
  const resume = await currentReaderResumeHref();
  if (resume) redirect(resume);
  return <MarketingHome />;
}

function MarketingHome() {
  return (
    <main id="main" className="dx-home flex w-full flex-1 flex-col bg-canvas">
      <Suspense fallback={null}><LandingReferralReminder landing="/"/></Suspense>
      <JsonLd value={websiteData()} />
      <JsonLd value={organizationData()} />
      <JsonLd value={faqData} />
      <section aria-labelledby="drashx-hero" className="py-7 sm:py-12 lg:py-14">
        <div className={`${shell} grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12`}>
          <div className="min-w-0 max-w-2xl">
            <h1 id="drashx-hero" className={heroHeadingClass}>
              {heroTitle}
            </h1>
            <p className={heroDescriptionClass}>
              {heroDescription}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
              <Suspense fallback={<><ProjectActionPlaceholder /><Skeleton className="h-11 w-28 max-w-full rounded-full" /></>}><ProjectAction showGuestLogin /></Suspense>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm leading-6 text-fg-secondary-elevated"><a href="#book-preview" className={`${accountSecondaryButtonClass} max-w-full`}><span className="min-w-0 wrap-anywhere">Explore sample book</span> <ArrowRight aria-hidden="true" className="size-4 shrink-0" /></a><Link href="/browse" className="inline-flex min-h-11 max-w-full min-w-0 items-center wrap-anywhere rounded-lg px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Read without an account</Link></div>
            <p className="mt-2 text-xs text-fg-secondary">Free to start. Your work stays yours. Editable Word export stays free.</p>
          </div>
          <MarketingHeroPhoto/>
        </div>
      </section>

      <MarketingBookSample/>
      <MarketingWorkflow/>
      <Suspense fallback={null}><HomeReviews className={`${shell} pb-12 sm:pb-16`}/></Suspense>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="faq-title">
        <h2 id="faq-title" className="font-display text-3xl font-semibold tracking-[-0.03em]">Common questions</h2>
        <div className="mt-5 divide-y divide-border-subtle rounded-3xl border border-border-subtle p-2">
          {faq.map(({question,answer}) => <details key={question} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-3 py-2 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 wrap-anywhere">{question}</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <p className="max-w-prose wrap-anywhere px-3 pt-1 pb-4 text-sm leading-6 text-fg-secondary-elevated sm:px-5">{answer}</p>
          </details>)}
        </div>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="get-started">
        <div className="grid min-w-0 grid-cols-1 gap-5 rounded-[1.75rem] border border-border-subtle p-5 text-fg-primary sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <h2 id="get-started" className="font-display text-balance text-3xl font-semibold tracking-[-0.03em]">Start with a verse</h2>
            <p className="mt-2 max-w-lg text-pretty wrap-anywhere leading-7">Find a passage you want to spend more time with, and give your notes a place to live.</p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Suspense fallback={<ProjectActionPlaceholder />}><ProjectAction /></Suspense>
            <Link href="/help/user-guide" className={`${accountSecondaryButtonClass} max-w-full`}><span className="min-w-0 wrap-anywhere">User Guide</span> <ArrowRight aria-hidden="true" className="size-4 shrink-0" /></Link>
          </div>
        </div>
        <Suspense fallback={null}><HomeConfigurationNotice /></Suspense>
      </section>
    </main>
  );
}

/** Deployment-time configuration may differ from the cached pre-render shell.
 * Resolve the notice only for the actual request so static HTML and RSC agree. */
async function HomeConfigurationNotice() {
  await connection();
  return supabaseEnv().configured ? null : <div className="mt-4"><NotConfigured /></div>;
}

function ProjectActionPlaceholder() {
  return <Skeleton className="h-12 w-[10.5rem] max-w-full rounded-full" />;
}

async function ProjectAction({showGuestLogin=false}:{showGuestLogin?:boolean}) {
  const [{ user }, resume] = await Promise.all([currentUser(), currentProjectResume()]);
  const Icon = resume ? SquarePen : FolderPlus;
  const label = resume ? (resume.project.role === "viewer" ? "Open project" : "Start writing") : "Get Started";
  const href = resume?.href ?? (user ? "/projects/new" : "/register?next=%2Fprojects%2Fnew");
  return <><Link href={href} prefetch={false} className={`${accountButtonClass} w-[10.5rem] max-w-full`}>
    <Icon aria-hidden="true" className="size-4 shrink-0" /> <span className="min-w-0 wrap-anywhere">{label}</span>
  </Link>{showGuestLogin&&!user&&<Link href="/login" prefetch={false} className={`${accountSecondaryButtonClass} max-w-full`}><LogIn aria-hidden="true" className="size-4 shrink-0"/> <span className="min-w-0 wrap-anywhere">Log in</span></Link>}</>;
}
