import { ArrowRight, BookOpen, ChevronDown, FilePenLine, FolderPlus, Layers3 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HomeManualGallery, type HomeGallerySlide } from "./components/home-manual-gallery";
import { HomeBookCovers } from "./components/home-book-covers";
import { ReaderSkeleton } from "./components/reader-skeleton";
import { Suspense } from "react";
import { JsonLd } from "./components/json-ld";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";
import { NotConfigured } from "./components/not-configured";
import { Skeleton } from "./components/skeleton";
import { homeDescription, organizationData, publicMetadata, websiteData } from "@/lib/public-seo";
import { currentProjectResume, currentReaderResumeHref } from "@/lib/project-resume";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export const metadata = publicMetadata("DrashX | Read and write Bible commentary", homeDescription, "/");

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
const features: readonly HomeGallerySlide[] = [
  {title:"Read the original",caption:"Compare the original language with English while keeping the passage and its commentary in view.",
    image:{src:"/marketing/gallery/tour-reader-desktop.webp",width:1440,height:730,alt:"Genesis in Hebrew and English next to verse-linked sample comments."}},
  {title:"Write at the verse",caption:"On a phone, open a verse’s commentary in its own panel. Your notes stay linked to that verse.",
    image:{src:"/marketing/gallery/tour-commentary-mobile.webp",width:780,height:1270,alt:"Mobile commentary panel for Genesis 1:1 in a sample project."}},
  {title:"Write a longer article",caption:"Give a chapter its own article, with headings and lists alongside your verse notes.",
    image:{src:"/marketing/gallery/tour-article-desktop.webp",width:1440,height:725,alt:"Article editor showing a sample Genesis chapter introduction and its formatting toolbar."}},
];
const exportLayouts: readonly HomeGallerySlide[] = [
  {title:"Matthew Numash Final",caption:"A cropped excerpt from the Matthew Numash manuscript, with Greek and English openings, commentary columns, and an inset chapter note.",
    image:{src:"/marketing/gallery/matthew-numash-opening-detail.webp",width:1048,height:312,alt:"Two cropped Matthew pages, one with Greek and one with English, each above two columns of commentary."}},
  {title:"Parallel text",caption:"A sample DrashX export places the original and English side by side, with verse-linked commentary below. Hebrew: Open Scriptures Hebrew Bible (CC BY 4.0). English: JPS 1917 (public domain).",
    image:{src:"/marketing/gallery/parallel-text.webp",width:672,height:547,alt:"Cropped Genesis export showing Hebrew and English in parallel and a boxed reading note."}},
  {title:"Standalone articles",caption:"A sample DrashX export starts a chapter article on its own page, then continues with the passage and commentary.",
    image:{src:"/marketing/gallery/separate-article-spread.webp",width:1064,height:449,alt:"Two cropped export pages: a chapter article on the left and the verse with commentary on the right."}},
];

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
      <JsonLd value={websiteData()} />
      <JsonLd value={organizationData()} />
      <JsonLd value={faqData} />
      <section aria-labelledby="drashx-hero" className="pt-9 sm:pt-14 lg:pt-20">
        <div className={`${shell} grid gap-8 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] lg:items-center lg:gap-10`}>
          <div className="min-w-0">
            <p className="mb-4 inline-flex min-h-8 max-w-full items-center gap-2 rounded-full bg-md-secondary-container px-3 py-1 text-sm font-medium text-md-on-secondary-container">
              <Layers3 aria-hidden="true" className="size-4 shrink-0" /> For biblical authors and translators
            </p>
            <h1 id="drashx-hero" className="font-display text-balance text-[clamp(2.55rem,4.85vw,4rem)] leading-[1.03] font-semibold tracking-[-0.045em]">
              Write Bible commentary beside the text.
            </h1>
            <p className="mt-5 max-w-[34rem] text-pretty text-base leading-7 text-fg-secondary-elevated sm:text-lg sm:leading-8">
              Study Scripture in Hebrew and Greek, write verse-by-verse commentary, and refine English translations in your own project.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
              <Suspense fallback={<ProjectActionPlaceholder />}><ProjectAction /></Suspense>
              <Link href="/browse" className={accountSecondaryButtonClass}>
                <BookOpen aria-hidden="true" className="size-4" /> Browse texts
              </Link>
            </div>
            <p className="mt-3 text-sm leading-6 text-fg-secondary-elevated">Start reading without an account.</p>
          </div>

          <figure className="dx-home-frame grid min-w-0 justify-items-center gap-3 rounded-[1.75rem] p-3 sm:rounded-[2.25rem] sm:p-5 lg:p-4 xl:p-5">
            <Image src="/marketing/reader-desktop.webp" width={1800} height={1088}
              sizes="(max-width: 1023px) 90vw, (max-width: 1220px) 53vw, 620px"
              fetchPriority="high"
              alt="DrashX reader with Hebrew and English Genesis on the left and verse-linked sample commentary on the right."
              className="hidden h-auto w-full rounded-2xl border border-border-subtle shadow-lg sm:block" />
            <Image src="/marketing/commentary-phone.webp" width={780} height={1480}
              sizes="(max-width: 380px) 56vw, 224px"
              fetchPriority="high"
              alt="Sample Genesis commentary and a footnote open in the DrashX phone reader."
              className="h-auto w-[min(63%,14rem)] rounded-2xl border border-border-subtle shadow-lg sm:hidden" />
            <figcaption className="max-w-full px-2 py-0.5 text-center text-xs font-medium leading-5 text-md-on-primary-container">
              Inside DrashX · Sample project
            </figcaption>
          </figure>
        </div>
      </section>

      <HomeManualGallery title="From passage to project"
        introduction="See how DrashX keeps the text and your writing together, on desktop and on your phone."
        className={`${shell} py-12 sm:py-16 lg:py-20`} slides={features} />

      <section className={`${shell} pb-12 sm:pb-16`} aria-labelledby="demo-title">
        <div className="grid gap-5 rounded-[1.75rem] bg-md-surface-container p-4 sm:p-7 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)] lg:items-center lg:gap-8">
          <div>
            <h2 id="demo-title" className="font-display text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              See commentary in action
            </h2>
            <p id="demo-description" className="mt-3 max-w-prose text-pretty leading-7 text-fg-secondary-elevated">
              In this silent sample, selecting Genesis 1:1 opens its commentary beside the verse.
            </p>
          </div>
          <video
            aria-labelledby="demo-title"
            aria-describedby="demo-description"
            controls
            playsInline
            preload="none"
            poster="/marketing/commentary-demo-poster.webp"
            width={1060}
            height={618}
            className="aspect-[1060/618] w-full rounded-2xl border border-border-subtle bg-surface"
          >
            <source src="/marketing/commentary-demo.webm" type="video/webm" />
            <source src="/marketing/commentary-demo.mp4" type="video/mp4" />
            This browser cannot play the demo.
          </video>
        </div>
      </section>

      <HomeManualGallery title="See what a book can look like"
        introduction="Browse a real manuscript excerpt and two layout examples made with the DrashX PDF exporter."
        className={`${shell} pb-12 sm:pb-16`} slides={exportLayouts}>
        <HomeBookCovers />
      </HomeManualGallery>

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
