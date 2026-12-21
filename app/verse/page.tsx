import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { publicMetadata } from "@/lib/public-seo";
import { connection } from "next/server";
import { Suspense } from "react";
import { verseOfTheDay } from "@/lib/verse-of-the-day";

export const metadata: Metadata = publicMetadata(
  "Verse of the day | DrashX",
  "A daily verse from the DrashX texts, with a link into the reader.",
  "/verse",
);

export default function VerseOfTheDayPage() {
  return (
    <Suspense fallback={<main className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-8"><h1 className="text-3xl font-semibold">Verse of the day</h1><p>Loading today’s verse…</p></main>}>
      <VerseOfTheDayBody />
    </Suspense>
  );
}

async function VerseOfTheDayBody() {
  await connection();
  const current = verseOfTheDay();
  return (
    <main id="main" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-5 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-semibold">Verse of the day</h1>
      {current ? (
        <article className="grid gap-4 rounded-3xl bg-md-surface-container p-5 sm:p-7">
          <p className="text-sm text-fg-secondary">
            <time dateTime={current.date}>{current.date}</time> UTC
          </p>
          <h2 className="text-2xl font-semibold">{current.bookTitle} {current.chapter}:{current.verse}</h2>
          <p lang={current.direction === "rtl" ? "he" : "grc"} dir={current.direction} className="whitespace-pre-wrap text-xl leading-8">{current.original}</p>
          <p className="whitespace-pre-wrap text-base leading-7">{current.translation}</p>
          <Link href={current.href} className={`${accountSecondaryButtonClass} w-fit`}>
            <BookOpen aria-hidden="true" className="size-4" /> Open this verse
          </Link>
        </article>
      ) : (
        <p>No public verse is available yet.</p>
      )}
    </main>
  );
}
