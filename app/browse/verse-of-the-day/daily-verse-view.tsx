import Link from "next/link";
import { BookOpen, CalendarDays } from "lucide-react";
import { InformationPageHeading, informationLinkClass } from "@/app/components/information-page-heading";
import { accountButtonClass } from "@/app/components/account-fields";
import { DailyVerseShare } from "@/app/components/daily-verse-share";
import { dailyVersePath, utcVerseDate, type dailyVerse } from "@/lib/daily-verse";
import { absoluteUrl } from "@/lib/public-seo";

export function DailyVerseView({ info }: { info: NonNullable<ReturnType<typeof dailyVerse>> }) {
  const today = info.date === utcVerseDate();
  return <main id="main" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-5 px-4 py-5 sm:px-6 sm:py-8">
    <InformationPageHeading title="Verse of the day" icon={<CalendarDays />} back={{ href: "/research/resources", label: "Back to Resources" }}>
      <p className="text-sm text-fg-secondary"><time dateTime={info.date}>{info.displayDate}</time> · {info.book.work === "tanakh" ? "Hebrew Bible" : "New Testament"}</p>
    </InformationPageHeading>
    <article aria-labelledby="daily-reference" className="grid min-w-0 gap-4">
      <h2 id="daily-reference" className="font-display text-xl font-semibold">{info.heading}</h2>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4">
          <figcaption className="text-sm font-medium text-fg-secondary">{info.original} · {info.book.work === "tanakh" ? "Open Scriptures Hebrew Bible" : "SBL Greek New Testament"} · CC BY 4.0</figcaption>
          <blockquote lang={info.book.work === "tanakh" ? "he" : "grc"} dir={info.book.direction} className={`wrap-anywhere font-normal ${info.book.work === "tanakh" ? "scripture-he" : "scripture-grc"}`}>{info.verse.original}</blockquote>
        </figure>
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4">
          <figcaption className="text-sm font-medium text-fg-secondary">English · {info.translation}</figcaption>
          <blockquote lang="en" dir="ltr" className="wrap-anywhere text-lg leading-relaxed">{info.verse.translation}</blockquote>
        </figure>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <Link href={`${info.chapterPath}?v=${info.number}#${encodeURIComponent(info.verse.osisId)}`} className={accountButtonClass}>
          <BookOpen aria-hidden="true" className="size-4" /> Read the full chapter
        </Link>
        <DailyVerseShare url={absoluteUrl(info.path)} />
      </div>
    </article>
    <div className="flex flex-wrap items-center justify-between gap-1">
      <Link href="/legal/attributions" className={informationLinkClass}>Text sources and licenses</Link>
      {!today && <Link href={dailyVersePath} className={informationLinkClass}>Today’s verse</Link>}
    </div>
    <p className="text-sm leading-6 text-fg-secondary">A new verse appears at midnight UTC from your selected tradition. Sharing links to the exact public verse, not your personal daily selection.</p>
  </main>;
}
