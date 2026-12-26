import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { dailyVerse } from "@/lib/daily-verse";
import { loadDailyVerseReligion } from "@/lib/daily-verse-preference";
import { DailyVerseView } from "../daily-verse-view";

// Resolve the selected date on request, rather than caching today at build time.
export const instant = false;

type Params = { params: Promise<{ date: string }> };

// Metadata never contains account-derived verse details or a chosen religion.
export const metadata: Metadata = noindexPublicMetadata("Verse of the day · DrashX", "Read a daily Scripture passage on DrashX.", "/browse/verse-of-the-day");

export default async function DatedDailyVerse({ params }: Params) {
  await connection();
  const { date } = await params;
  const religion=await loadDailyVerseReligion();
  const info = dailyVerse(date,religion);
  if (!info) notFound();
  return <DailyVerseView info={info} />;
}
