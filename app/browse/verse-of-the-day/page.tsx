import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { dailyVerse, dailyVersePath, utcVerseDate } from "@/lib/daily-verse";
import { publicMetadata } from "@/lib/public-seo";
import { DailyVerseView } from "./daily-verse-view";

export const metadata: Metadata = publicMetadata(
  "Verse of the day | DrashX",
  "Read a daily Scripture passage in its original language and English, with its full chapter and attributable sources.",
  dailyVersePath,
);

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
  const info = dailyVerse(utcVerseDate());
  if (!info) notFound();
  return <DailyVerseView info={info} />;
}
