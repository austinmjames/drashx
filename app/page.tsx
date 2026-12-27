import {infoPillClass} from "@/app/components/neutral-pill";
import { ArrowRight, BookOpen, ChevronDown, SquarePen, FolderPlus, Layers, LogIn } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {LandingReferralReminder} from "./components/landing-referral-reminder";
import { Suspense } from "react";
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
const scriptureAvailability = "Read the Hebrew Bible and Greek New Testament alongside their English editions (JPS 1917 and the World English Bible)."
  + (availableWorks.has("book-of-mormon") ? " The Book of Mormon is available in historical English editions." : "")
  + (availableWorks.has("quran") ? " The Quran is available in Arabic with a read-only English reference translation." : "");
const heroTitle = "Write Bible commentary beside the text.";
const heroDescription = "Study Scripture, compare available original languages and English editions, write verse-linked commentary, and refine editable translations in your own project.";

const faq = [
  { question:"What is DrashX?", answer:"DrashX is a Scripture-study workspace for reading texts, writing verse-linked commentary, and editing translations where the edition permits it." },
  { question:"Which texts can I read?", answer:scriptureAvailability },
  { question:"Can other people work on my project?", answer:"Yes. Invite collaborators to a project and choose whether they can view or edit. Notes stay in the project unless you choose to share them." },
  { question:"Does it cost anything to start?", answer:"You can read without an account. The Free and Pro tiers shown on the pricing page are planned and are not in effect." },
  { question:"Can I export my work?", answer:"Yes. Open Export PDF from Project Details on a computer or tablet to choose what to include, then preview and download your PDF." },
] as const;
const faqData = {
  "@context":"https://schema.org",
  "@type":"FAQPage",
  mainEntity:faq.map(({question,answer})=>({
    "@type":"Question",name:question,acceptedAnswer:{"@type":"Answer",text:answer},
  })),
};

const shell = "mx-auto w-full max-w-6xl px-4 sm:px-8";
const heroHeadingClass = "font-display text-balance wrap-anywhere text-[clamp(2.55rem,4.85vw,4rem)] leading-[1.03] font-semibold tracking-[-0.045em]";
const heroDescriptionClass = "mx-auto mt-5 max-w-[34rem] text-pretty wrap-anywhere text-base leading-7 text-fg-secondary-elevated sm:text-lg sm:leading-8";

function MarketingHomeSkeleton() {
  return <main id="main" aria-busy="true" aria-label="Loading DrashX" data-home-skeleton className="dx-home flex w-full flex-1 flex-col bg-canvas">
    <section className="py-10 sm:py-14 lg:py-20" aria-hidden="true">
      <div className={shell}>
        <div className="mx-auto max-w-2xl text-center">
          <Skeleton className="mx-auto mb-4 h-8 w-52 max-w-full rounded-full" />
          <div className={`relative ${heroHeadingClass}`}><span className="invisible">{heroTitle}</span><div className="absolute inset-0 flex flex-col justify-evenly gap-2"><Skeleton className="mx-auto h-[0.8em] w-[90%]" /><Skeleton className="mx-auto h-[0.8em] w-[64%]" /></div></div>
          <div className={`relative ${heroDescriptionClass}`}><span className="invisible">{heroDescription}</span><div className="absolute inset-0 flex flex-col justify-evenly gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="mx-auto h-4 w-4/5" /></div></div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3"><ProjectActionPlaceholder /><Skeleton className="h-12 w-[9.5rem] max-w-full rounded-full" /></div>
          <Skeleton className="mx-auto mt-3 h-6 w-48 max-w-full" />
        </div>
      </div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <div className="grid gap-2 sm:grid-cols-3">{Array.from({length:3},(_,index)=><div key={index} className="flex min-w-0 items-start gap-3 rounded-2xl bg-md-surface-container p-4"><Skeleton className="mt-0.5 size-5 shrink-0"/><div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-6 w-20"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-3/4"/></div></div>)}</div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <Skeleton className="h-9 w-48 max-w-full" />
      <div className="mt-5 divide-y divide-border-subtle rounded-3xl bg-md-surface-container p-2">{faq.map(({question})=><div key={question} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2 sm:px-5"><Skeleton className="h-4 w-2/3"/><Skeleton className="size-4 shrink-0"/></div>)}</div>
    </section>
    <section className={`${shell} pb-12 sm:pb-16`} aria-hidden="true">
      <div className="grid min-w-0 grid-cols-1 gap-5 rounded-[1.75rem] bg-md-primary-container p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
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
      <section aria-labelledby="drashx-hero" className="py-10 sm:py-14 lg:py-20">
        <div className={`${shell}`}>
          <div className="mx-auto max-w-2xl text-center">
            <p className={`mb-4 ${infoPillClass}`}>
              <Layers aria-hidden="true" className="size-4 shrink-0" /> For biblical authors and translators
            </p>
            <h1 id="drashx-hero" className={heroHeadingClass}>
              {heroTitle}
            </h1>
            <p className={heroDescriptionClass}>
              {heroDescription}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <Suspense fallback={<><ProjectActionPlaceholder /><Skeleton className="h-11 w-28 max-w-full rounded-full" /></>}><ProjectAction showGuestLogin /></Suspense>
            </div>
            <p className="mt-3 text-sm leading-6 text-fg-secondary-elevated"><Link href="/browse" className="inline-flex min-h-11 items-center rounded-lg px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Read without an account</Link></p>
          </div>

        </div>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="features-title">
        <h2 id="features-title" className="sr-only">What you can do</h2>
        <ul className="grid gap-2 sm:grid-cols-3">
          {[
            {Icon:BookOpen,title:"Read",description:"Compare available original languages and English editions."},
            {Icon:SquarePen,title:"Write",description:"Build verse-linked commentary and chapter articles."},
            {Icon:Layers,title:"Publish",description:"Prepare a manuscript and export a PDF."},
          ].map(({Icon,title,description})=><li key={title} className="flex min-w-0 items-start gap-3 rounded-2xl bg-md-surface-container p-4">
            <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fg-primary"/>
            <div className="min-w-0"><h3 className="font-semibold">{title}</h3><p className="mt-1 wrap-anywhere text-sm leading-6 text-fg-secondary">{description}</p></div>
          </li>)}
        </ul>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="faq-title">
        <h2 id="faq-title" className="font-display text-3xl font-semibold tracking-[-0.03em]">Common questions</h2>
        <div className="mt-5 divide-y divide-border-subtle rounded-3xl bg-md-surface-container p-2">
          {faq.map(({question,answer}) => <details key={question} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-3 py-2 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 wrap-anywhere">{question}</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <p className="max-w-prose wrap-anywhere px-3 pt-1 pb-4 text-sm leading-6 text-fg-secondary-elevated sm:px-5">{answer}</p>
          </details>)}
        </div>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="get-started">
        <div className="grid min-w-0 grid-cols-1 gap-5 rounded-[1.75rem] bg-md-primary-container p-5 text-md-on-primary-container sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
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
  const label = resume ? (resume.project.role === "viewer" ? "Open project" : "Start writing") : "Start a project";
  const href = resume?.href ?? (user ? "/projects/new" : "/register?next=%2Fprojects%2Fnew");
  return <><Link href={href} prefetch={false} className={`${accountButtonClass} w-[10.5rem] max-w-full`}>
    <Icon aria-hidden="true" className="size-4 shrink-0" /> <span className="min-w-0 wrap-anywhere">{label}</span>
  </Link>{showGuestLogin&&!user&&<Link href="/login" prefetch={false} className={`${accountSecondaryButtonClass} max-w-full`}><LogIn aria-hidden="true" className="size-4 shrink-0"/> <span className="min-w-0 wrap-anywhere">Log in</span></Link>}</>;
}
