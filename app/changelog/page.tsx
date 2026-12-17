import Link from "next/link";
import { BookOpen, Rss, ScrollText } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { publicReleases } from "@/data/public-releases";
import { releaseFeedPath, releaseFeedType } from "@/lib/release-rss";
import { publicMetadata } from "@/lib/public-seo";

const changelogMetadata = publicMetadata(
  "Changelog | DrashX",
  "See what’s new in DrashX, from the Scripture reader to project writing and commentary.",
  "/changelog",
  "/changelog/opengraph-image",
  "What’s new in DrashX",
);

export const metadata = {
  ...changelogMetadata,
  alternates: {
    ...changelogMetadata.alternates,
    types: { [releaseFeedType]: [{ url: releaseFeedPath, title: "DrashX Changelog" }] },
  },
};

export default function ChangelogPage() {
  return (
    <main id="main" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <header className="grid gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-md-secondary-container text-md-on-secondary-container"><ScrollText aria-hidden="true" className="size-6" /></span>
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">What’s new in DrashX</h1>
        <p className="max-w-prose leading-relaxed text-fg-secondary">Release notes for the Scripture reader, writing projects, and commentary.</p>
        <a href={releaseFeedPath} className={`${accountSecondaryButtonClass} min-h-11 w-fit`}><Rss aria-hidden="true" className="size-4" /> Subscribe via RSS</a>
      </header>
      <ol aria-label="Releases" className="grid gap-4">
        {publicReleases.map(release => (
          <li key={release.version}>
            <article aria-labelledby={release.version} className="grid gap-3 rounded-3xl bg-md-surface-container p-5 sm:p-7">
              <p className="flex flex-wrap items-center gap-3 text-sm text-fg-secondary">
                <span className="rounded-full bg-md-secondary-container px-3 py-1 font-semibold text-md-on-secondary-container">{release.version}</span>
                <time dateTime={"publishedAt" in release ? release.publishedAt : release.date}>{release.displayDate}</time>
              </p>
              <h2 id={release.version} className="text-2xl font-semibold">{release.title}</h2>
              <p>{release.summary}</p>
              <ul className="ms-5 list-disc space-y-2 leading-relaxed text-fg-secondary">
                {release.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
              </ul>
            </article>
          </li>
        ))}
      </ol>
      <Link href="/browse" className={`${accountSecondaryButtonClass} w-fit`}><BookOpen aria-hidden="true" className="size-4" /> Browse texts</Link>
    </main>
  );
}
