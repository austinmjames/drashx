import { ArrowRight, BookOpen, ChevronDown, FilePenLine, FolderPlus, Layers3 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {LandingReferralReminder} from "./components/landing-referral-reminder";
import { ReaderSkeleton } from "./components/reader-skeleton";
import { Suspense } from "react";
import { JsonLd } from "./components/json-ld";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";
import { NotConfigured } from "./components/not-configured";
import { Skeleton } from "./components/skeleton";
import { homeDescription, homeTitle, homeShareAlt, homeShareImage, organizationData, publicMetadata, websiteData } from "@/lib/public-seo";
import { currentProjectResume, currentReaderResumeHref } from "@/lib/project-resume";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export const metadata = publicMetadata(homeTitle, homeDescription, "/", homeShareImage, homeShareAlt);

const faq = [
  { question:"What is DrashX?", answer:"DrashX is a Bible-study workspace for reading Scripture, writing verse-by-verse commentary, and editing English translations in your own projects." },
  { question:"Which texts can I read?", answer:"You can read the Hebrew Bible and Greek New Testament alongside English translations. The default English editions are JPS 1917 for the Hebrew Bible and the World English Bible for the New Testament." },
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

export default function Home() {
  return <Suspense fallback={<main id="main" className="flex flex-1 flex-col"><ReaderSkeleton /></main>}>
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
            <p className="mb-4 inline-flex min-h-8 max-w-full items-center gap-2 rounded-full bg-md-secondary-container px-3 py-1 text-sm font-medium text-md-on-secondary-container">
              <Layers3 aria-hidden="true" className="size-4 shrink-0" /> For biblical authors and translators
            </p>
            <h1 id="drashx-hero" className="font-display text-balance text-[clamp(2.55rem,4.85vw,4rem)] leading-[1.03] font-semibold tracking-[-0.045em]">
              Write Bible commentary beside the text.
            </h1>
            <p className="mx-auto mt-5 max-w-[34rem] text-pretty text-base leading-7 text-fg-secondary-elevated sm:text-lg sm:leading-8">
              Study Scripture in Hebrew and Greek, write verse-by-verse commentary, and refine English translations in your own project.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <Suspense fallback={<ProjectActionPlaceholder />}><ProjectAction /></Suspense>
              <Link href="/browse" className={accountSecondaryButtonClass}>
                <BookOpen aria-hidden="true" className="size-4" /> Browse texts
              </Link>
            </div>
            <p className="mt-3 text-sm leading-6 text-fg-secondary-elevated">Start reading without an account.</p>
          </div>

        </div>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="features-title">
        <h2 id="features-title" className="sr-only">What you can do</h2>
        <ul className="grid gap-2 sm:grid-cols-3">
          {[
            {Icon:BookOpen,title:"Read",description:"Compare Hebrew and Greek with English translations."},
            {Icon:FilePenLine,title:"Write",description:"Build verse-linked commentary and chapter articles."},
            {Icon:Layers3,title:"Publish",description:"Prepare a manuscript and export a PDF."},
          ].map(({Icon,title,description})=><li key={title} className="flex min-w-0 items-start gap-3 rounded-2xl bg-md-surface-container p-4">
            <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-md-primary"/>
            <div className="min-w-0"><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm leading-6 text-fg-secondary">{description}</p></div>
          </li>)}
        </ul>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="faq-title">
        <h2 id="faq-title" className="font-display text-3xl font-semibold tracking-[-0.03em]">Common questions</h2>
        <div className="mt-5 divide-y divide-border-subtle rounded-3xl bg-md-surface-container p-2">
          {faq.map(({question,answer}) => <details key={question} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-3 py-2 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring sm:px-5 [&::-webkit-details-marker]:hidden">
              {question}<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <p className="max-w-prose px-3 pt-1 pb-4 text-sm leading-6 text-fg-secondary-elevated sm:px-5">{answer}</p>
          </details>)}
        </div>
      </section>

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="get-started">
        <div className="grid gap-5 rounded-[1.75rem] bg-md-primary-container p-5 text-md-on-primary-container sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <h2 id="get-started" className="font-display text-balance text-3xl font-semibold tracking-[-0.03em]">Start with a verse</h2>
            <p className="mt-2 max-w-lg text-pretty leading-7">Find a passage you want to spend more time with, and give your notes a place to live.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Suspense fallback={<ProjectActionPlaceholder />}><ProjectAction /></Suspense>
            <Link href="/help/user-guide" className={accountSecondaryButtonClass}>User Guide <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
        </div>
        {!supabaseEnv().configured && <div className="mt-4"><NotConfigured /></div>}
      </section>
    </main>
  );
}

function ProjectActionPlaceholder() {
  return <Skeleton className="h-12 w-[10.5rem] rounded-full" />;
}

async function ProjectAction() {
  const [{ user }, resume] = await Promise.all([currentUser(), currentProjectResume()]);
  const Icon = resume ? FilePenLine : FolderPlus;
  const label = resume ? (resume.project.role === "viewer" ? "Open project" : "Start writing") : "Start a project";
  const href = resume?.href ?? (user ? "/projects/new" : "/register?next=%2Fprojects%2Fnew");
  return <Link href={href} prefetch={false} className={`${accountButtonClass} min-w-[10.5rem]`}>
    <Icon aria-hidden="true" className="size-4" /> {label}
  </Link>;
}
