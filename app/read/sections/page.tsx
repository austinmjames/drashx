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
      <Link href="/browse" className="inline-flex min-h-11 w-fit items-center underline">Book browser</Link>
      <header className="grid gap-2">
        <BookOpen aria-hidden="true" size={20} strokeWidth={1.5}/>
        <h1 className="font-display text-[28px] font-semibold">Section reader</h1>
        <p className="text-sm leading-6 text-fg-secondary">Browse editions, tractates, and other reading outlines beyond chapters and verses.</p>
      </header>
      {result.kind === "unconfigured" ? <p>The section library is not configured.</p> :
        result.kind === "unavailable" ? <p role="alert">The section library is unavailable. Try again later.</p> :
        result.works.length ? (
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {result.works.map(work => (
              <li key={work.id}>
                <Link className="flex min-h-11 min-w-0 items-center justify-between gap-3 py-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" href={sectionReaderHref(work.slug)}>
                  <span>{work.title}</span><ChevronRight size={16} className="shrink-0" aria-hidden="true"/>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>No section-based works are available yet.</p>}
    </main>
  );
}
