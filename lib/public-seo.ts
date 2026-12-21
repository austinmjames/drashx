import { publicBookIntros } from "@/data/public-book-intros";
import { siteSocials } from "./site-socials";
import type { Metadata } from "next";
import { bookRefs, browsePath, categoryChain, categoryBySlug, readPath, type BrowseTarget } from "@/lib/library";
import { findCatalogBook, publicBooks, publicOpeningVerse, publicReferenceVerse } from "@/lib/scripture";
import { siteUrl } from "@/lib/site-url";
import { traditionPathForBook, type TraditionView } from "@/lib/tradition-browse";
import { readerBookName } from "@/lib/reader-names";
import { httpsProfileUrl, type PublishedProfile } from "@/lib/public-profile";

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
  const root = { name: "Browse texts", path: "/browse" };
  if (target.kind === "index") return [root];
  if (target.kind === "book") return [root, ...bookCrumbs(target.book.slug)];
  const parent = { name: target.category.name, path: browsePath([target.category.slug]) };
  if (target.kind === "category") return [root, parent];
  return [root, parent, { name: target.subcategory.name, path: browsePath([target.category.slug, target.subcategory.slug]) }];
}

export function bookSeo(slug: string) {
  const book = findCatalogBook(slug);
  if (!book || !book.chapters.length) return null;
  const original = book.direction === "rtl" ? "Hebrew" : "Greek";
  const translation = book.direction === "rtl" ? "JPS 1917" : "World English Bible";
  const intro = publicBookIntros[book.slug];
  const count = book.chapters.length;
  const span = count === 1 ? "1 chapter" : `${count} chapters`;
  const title = `${book.title} — ${original} & English, ${span} | DrashX`;
  const description = truncateText(`Read ${book.title} in ${original} and English (${translation}). ${intro ?? `Browse ${span} and read the texts side by side.`}`, 190);
  return { book, intro, original, translation, title, description };
}

export function relatedBooks(slug: string) {
  const books = publicBooks().filter(book => book.chapters.length > 0);
  const current = books.findIndex(book => book.slug === slug);
  if (current < 0) return [];
  const group = bookRefs().find(book => book.slug === slug)?.categorySlug;
  const sameCategory = new Set(bookRefs().filter(book => book.categorySlug === group).map(book => book.slug));
  const previous = books[current - 1];
  const next = books[current + 1];
  const candidates = [previous, next].filter(book => book && book.work === books[current].work);
  const extra = books.filter(book => book.slug !== slug && sameCategory.has(book.slug) &&
    !candidates.some(neighbor => neighbor.slug === book.slug)).slice(0, 2);
  return [...candidates, ...extra].flatMap(book => {
    const path = bookCrumbs(book.slug).at(-1)?.path;
    return path ? [{href:path,name:book.title}] : [];
  });
}


// Shared texts keep one canonical URL, while a reader browsing within a
// religion sees its own book names, breadcrumb paths and ordering.
export function traditionBookSeo(view: TraditionView) {
  const seo = view.book && bookSeo(view.book.slug);
  if (!seo) return null;
  const canonical = bookCrumbs(seo.book.slug).at(-1)?.path;
  if (!canonical) return null;
  const ordered: string[] = [];
  const walk = (sections: typeof view.tradition.sections) => {
    for (const section of sections) {
      if (section.book) ordered.push(section.book.slug);
      if (section.books) ordered.push(...section.books.map(book=>book.slug));
      if (section.sections) walk(section.sections);
    }
  };
  walk(view.tradition.sections);
  const books = ordered.flatMap(slug => {
    const book=findCatalogBook(slug);
    return book?.chapters.length && book.work===seo.book.work ? [book] : [];
  });
  const at=books.findIndex(book=>book.slug===seo.book.slug);
  const ownPath=traditionPathForBook(view.tradition.id,seo.book.slug);
  const parent=ownPath?.slice(0,-1).join("/");
  const neighbors=[books[at-1],books[at+1]].filter((book):book is NonNullable<typeof book>=>Boolean(book));
  const extra=books.filter(book=>book.slug!==seo.book.slug&&!neighbors.some(item=>item.slug===book.slug)
    && traditionPathForBook(view.tradition.id,book.slug)?.slice(0,-1).join("/")===parent).slice(0,2);
  const related=[...neighbors,...extra].flatMap(book=>{
    const path=traditionPathForBook(view.tradition.id,book.slug);
    return path?[{href:browsePath(path),name:readerBookName(view.tradition.naming,book.slug,book.title)}]:[];
  });
  const trail=[{name:"Browse texts",path:"/browse?tradition=all"},...view.trail.map(step=>({name:step.label,path:browsePath(step.path)}))];
  const count=seo.book.chapters.length;
  const span=count===1?"1 chapter":`${count} chapters`;
  return {...seo,canonical,trail,related,
    title:`${view.title} — ${seo.original} & English, ${span} | DrashX`,
    description:truncateText(`Read ${view.title} in ${seo.original} and English (${seo.translation}). ${seo.intro??`Browse ${span} and read alongside an English translation.`}`,190),
  };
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
  const crumbs = [{ name: "Browse texts", path: "/browse" }, ...bookCrumbs(book.slug), { name: heading, path }];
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

export function organizationData() {
  return {
    "@context": "https://schema.org", "@type": "Organization",
    "@id": `${absoluteUrl("/")}#organization`,
    name: "DrashX", url: absoluteUrl("/"),
    sameAs: siteSocials.map(({ href }) => href),
  };
}

export function websiteData() {
  return {
    "@context": "https://schema.org", "@type": "WebSite", name: "DrashX", url: absoluteUrl("/"),
  };
}

const publicHandle = /^[a-z][a-z0-9-]{2,29}$/;

/** Metadata for a consented public profile. The caller must already have a published row. */
export function profileSeo(profile: Pick<PublishedProfile, "public_name" | "handle" | "bio">) {
  if (!profile.handle || !publicHandle.test(profile.handle)) return null;
  const name = profile.public_name.trim();
  if (!name) return null;
  const path = `/people/${profile.handle}`;
  const bio = profile.bio.replace(/\s+/gu, " ").trim();
  return {
    path,
    name,
    title: `${name} · DrashX`,
    description: truncateText(bio || `Public profile of ${name} on DrashX.`, 190),
  };
}

export function unpublishedProfileMetadata(): Metadata {
  return { title: "Public profile · DrashX", robots: { index: false, follow: true } };
}

export function personData(profile: PublishedProfile) {
  const seo = profileSeo(profile);
  if (!seo) return null;
  const author = httpsProfileUrl(profile.author_url);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: seo.name,
    url: absoluteUrl(seo.path),
    description: seo.description,
    ...(author ? { sameAs: [author] } : {}),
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

/** Canonical guest verse excerpts come only from the committed public corpus. */
export function verseSeo(bookParam: string, chapterParam: string, verseParam: string) {
  if (!/^\d{1,3}$/.test(chapterParam) || !/^\d{1,3}$/.test(verseParam)) return null;
  const chapter = chapterSeo(bookParam, chapterParam);
  const number = Number(verseParam);
  if (!chapter || number < 1) return null;
  const verse = publicReferenceVerse(chapter.book, chapter.chapter, number);
  if (!verse || !(verse.original.trim() || verse.translation.trim())) return null;
  const heading = `${chapter.heading}:${number}`;
  const path = `${chapter.path}/${number}`;
  const excerpt = truncateText((verse.translation || verse.original).replace(/\s+/gu, " ").trim(), 210);
  const title = `${heading} — ${chapter.original} & English | DrashX`;
  const description = truncateText(`Read ${heading} in ${chapter.original} and English. ${excerpt}`, 190);
  return {...chapter, verse, number, heading, path, title, description, excerpt,
    image: `/share/${chapter.book.slug}/${chapter.chapter}/${number}/card.png`,
    chapterPath: chapter.path, crumbs: [...chapter.crumbs, {name: heading, path}]};
}
