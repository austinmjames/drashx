import { pageTitleClass } from "@/app/components/page-header";
import { LanguageAvailabilityBadge } from "@/app/components/language-availability";
import { PageBackLink, pageTitleRowClass } from "@/app/components/page-back-link";
import { StatusNotice } from "@/app/components/status-notice";
import { Layers } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { listSectionWorks, sectionReaderHref } from "@/lib/section-reader";
import LoadingSections from "./loading";

export const metadata: Metadata = {
  title:"Section reader · DrashX",
  description:"Find and read works organized into editions, tractates, and other nested sections.",
};

export default function SectionsHome() {
  return <Suspense fallback={<LoadingSections/>}><SectionWorks/></Suspense>;
}

async function SectionWorks() {
  await connection();
  const result = await listSectionWorks();
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6 px-4 py-8 md:px-6">
      <header className="grid gap-2">
        <div className={pageTitleRowClass}>
          <PageBackLink href="/browse" label="Back to Browse texts" />
          <BookOpen aria-hidden="true" size={20} className="shrink-0 text-fg-secondary" />
          <h1 className={pageTitleClass}>Section reader</h1>
        </div>
        <p className="text-sm leading-6 text-fg-secondary">Browse editions, tractates, and other reading outlines beyond chapters and verses.</p>
      </header>
      {result.kind === "unconfigured" ? <StatusNotice tone="warning">The section catalog is not configured.</StatusNotice> :
        result.kind === "unavailable" ? <StatusNotice tone="error">The section catalog is unavailable. Try again later.</StatusNotice> :
        result.works.length ? (
          <ul className="divide-y divide-border-strong rounded-2xl bg-md-surface-container p-1.5">
            {result.works.map(work => (
              <li key={work.id}>
                <Link className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl px-2 py-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" href={sectionReaderHref(work.slug)}>
                  <Layers aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0 flex-1">{work.title}</span><LanguageAvailabilityBadge availability={work.availability}/><ChevronRight size={16} className="shrink-0 rtl:rotate-180" aria-hidden="true"/>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>No section-based works are available yet.</p>}
    </main>
  );
}
