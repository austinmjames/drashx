import type { Metadata } from "next";
import { bookRefs, browsePath, categoryChain, categoryBySlug, readPath, type BrowseTarget } from "@/lib/library";
import { findCatalogBook, publicBooks, publicOpeningVerse } from "@/lib/scripture";
import { siteUrl } from "@/lib/site-url";

export const homeDescription = "Read the Hebrew Tanakh and Greek New Testament alongside English translations, and write collaborative Bible commentary.";
export const readerImage = "/share/card.png";

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl()).href;
}

export function publicMetadata(title: string, description: string, path: string, image = readerImage, imageAlt = "DrashX reading preview"): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "DrashX", locale: "en_US", title, description, url,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: imageUrl, alt: imageAlt }] },
  };
}

type Crumb = { name: string; path: string };

function bookCrumbs(slug: string): Crumb[] {
  const book = bookRefs().find((entry) => entry.slug === slug);
  if (!book) return [];
  const chain = categoryChain(book.categorySlug).reverse();
  return [...chain.map((step, index) => ({
    name: categoryBySlug(step)?.name ?? step,
    path: browsePath(chain.slice(0, index + 1)),
  })), { name: book.title, path: browsePath([...chain, book.slug]) }];
}

export function browseCrumbs(target: Exclude<BrowseTarget, { kind: "missing" }>): Crumb[] {
  const root = { name: "Book browser", path: "/browse" };
  if (target.kind === "index") return [root];
  if (target.kind === "book") return [root, ...bookCrumbs(target.book.slug)];
  const parent = { name: target.category.name, path: browsePath([target.category.slug]) };
  if (target.kind === "category") return [root, parent];
  return [root, parent, { name: target.subcategory.name, path: browsePath([target.category.slug, target.subcategory.slug]) }];
}

export function chapterSeo(bookParam: string, chapterParam: string | number) {
  const book = findCatalogBook(bookParam);
  const chapter = Number(chapterParam);
  if (!book || !Number.isSafeInteger(chapter) || !book.chapters.includes(chapter)) return null;
  const translation = book.direction === "rtl" ? "JPS 1917" : "WEB";
  const original = book.direction === "rtl" ? "Hebrew" : "Greek";
  const verse = publicOpeningVerse(book, chapter)?.translation ?? "";
  const plainVerse = verse.replace(/\s+/g, " ").trim();
  const excerpt = truncateText(plainVerse, 260);
  const heading = `${book.title} ${chapter}`;
  const path = readPath(book.slug, chapter);
  const title = `${heading} — ${original} & English (${translation}) | DrashX`;
  const description = truncateText(`Read ${heading} in ${original} and English (${translation}).${excerpt ? ` ${excerpt}` : ""}`, 190);
  const image = `/share/${book.slug}/${chapter}/card.png`;
  const crumbs = [{ name: "Book browser", path: "/browse" }, ...bookCrumbs(book.slug), { name: heading, path }];
  return { book, chapter, heading, original, translation, excerpt, path, title, description, image, crumbs };
}

function truncateText(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const prefix = value.slice(0, limit - 1);
  return `${prefix.replace(/\s+\S*$/, "")}…`;
}

export function breadcrumbsData(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(({ name, path }, index) => ({
      "@type": "ListItem", position: index + 1, name, item: absoluteUrl(path),
    })),
  };
}

export function bookData(name: string, path: string, language: string) {
  return { "@context": "https://schema.org", "@type": "Book", name, url: absoluteUrl(path), inLanguage: [language, "en"] };
}

export function websiteData() {
  return {
    "@context": "https://schema.org", "@type": "WebSite", name: "DrashX", url: absoluteUrl("/"),
    potentialAction: {
      "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/read")}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function publicSitemapPaths(): string[] {
  const paths = new Set(["/", "/browse"]);
  for (const book of publicBooks()) {
    for (const crumb of bookCrumbs(book.slug)) paths.add(crumb.path);
    for (const chapter of book.chapters) paths.add(readPath(book.slug, chapter));
  }
  return [...paths];
}
