import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { dailyVerse, utcVerseDate } from "@/lib/daily-verse";
import { loadDailyVerseReligion } from "@/lib/daily-verse-preference";
import { DailyVerseView } from "./daily-verse-view";

export const metadata: Metadata = noindexPublicMetadata("Verse of the day · DrashX", "Read a daily Scripture passage on DrashX.", "/browse/verse-of-the-day");

export default function VerseOfTheDay() {
  return <Suspense fallback={<main id="main" aria-busy="true" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-5 px-4 py-5 sm:px-6 sm:py-8">
    <Skeleton className="h-10 w-56 max-w-full" />
    <Skeleton className="h-5 w-40 max-w-full" />
    <div className="grid gap-3 sm:grid-cols-2"><Skeleton className="h-32"/><Skeleton className="h-32"/></div>
    <Skeleton className="h-12 w-48 max-w-full" />
  </main>}><TodayVerse /></Suspense>;
}

async function TodayVerse() {
  await connection();
  const religion=await loadDailyVerseReligion();
  const info = dailyVerse(utcVerseDate(),religion);
  if (!info) notFound();
  return <DailyVerseView info={info} />;
}
