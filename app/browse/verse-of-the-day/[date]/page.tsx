import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { dailyVerse } from "@/lib/daily-verse";
import { publicMetadata } from "@/lib/public-seo";
import { DailyVerseView } from "../daily-verse-view";

// Resolve the selected date on request, rather than caching today at build time.
export const instant = false;

type Params = { params: Promise<{ date: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const { date } = await params;
  const info = dailyVerse(date);
  if (!info) notFound();
  return {
    ...publicMetadata(`${info.heading} · Verse of the day | DrashX`, info.description, info.datedPath, info.image, `${info.heading} verse preview`),
    // Dated copies are shareable, not an infinite duplicate search index.
    robots: { index: false, follow: true },
  };
}

export default async function DatedDailyVerse({ params }: Params) {
  await connection();
  const { date } = await params;
  const info = dailyVerse(date);
  if (!info) notFound();
  return <DailyVerseView info={info} />;
}
