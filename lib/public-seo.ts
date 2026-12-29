import { publicBookIntros } from "@/data/public-book-intros";
import { siteSocials } from "./site-socials";
import { bookRefs, browsePath, categoryChain, categoryBySlug, readPath, type BrowseTarget } from "@/lib/library";
import { findCatalogBook, publicBooks, publicOpeningVerse, publicReferenceVerse } from "@/lib/scripture";
import { siteUrl } from "@/lib/site-url";
import { traditionPathForBook, traditions, traditionView, type TraditionView } from "@/lib/tradition-browse";
import { readerBookName } from "@/lib/reader-names";
import { scriptureOriginalLabel, scriptureTranslationLabel } from "@/data/scripture-collections";

export {homeTitle,homeDescription,homeShareImage,homeShareAlt} from "./home-share-brand";
export const readerImage = "/share/card.png";

import { absoluteUrl } from "./public-page-metadata";
export { absoluteUrl, publicMetadata } from "./public-page-metadata";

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
  const original = scriptureOriginalLabel(book.languageCode, book.work);
  const translation = book.work === "tanakh" ? "JPS 1917" : book.work === "nt" ? "World English Bible" : scriptureTranslationLabel(book.work, book.translationTitle);
  const intro = publicBookIntros[book.slug];
  const count = book.chapters.length;
  const span = book.work === "quran" ? `Surah ${book.chapters[0]}, ${book.verses} ayahs` : count === 1 ? "1 chapter" : `${count} chapters`;
  const pair = book.languageCode === "en" ? "English" : `${original} & English`;
  const title = `${book.title} — ${pair}, ${span} | DrashX`;
  const description = truncateText(`Read ${book.title} in ${pair} · ${translation}. ${intro ?? `Browse ${span} and read the texts side by side.`}`, 190);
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
    title:`${view.title} — ${seo.book.languageCode === "en" ? "English" : seo.original + " & English"}, ${span} | DrashX`,
    description:truncateText(`Read ${view.title} in ${seo.book.languageCode === "en" ? "English" : seo.original + " and English"} · ${seo.translation}. ${seo.intro??`Browse ${span} and read alongside an English translation.`}`,190),
  };
}

export function chapterSeo(bookParam: string, chapterParam: string | number) {
  const book = findCatalogBook(bookParam);
  const chapter = Number(chapterParam);
  if (!book || !Number.isSafeInteger(chapter) || !book.chapters.includes(chapter)) return null;
  const translation = scriptureTranslationLabel(book.work, book.translationTitle);
  const original = scriptureOriginalLabel(book.languageCode, book.work);
  const verse = publicOpeningVerse(book, chapter)?.translation ?? "";
  const plainVerse = verse.replace(/\s+/g, " ").trim();
  const excerpt = truncateText(plainVerse, 260);
  const heading = `${book.title} ${book.work === "quran" ? "Surah " : ""}${chapter}`;
  const path = readPath(book.slug, chapter);
  const pair = book.languageCode === "en" ? "English" : `${original} & English`;
  const edition = translation.includes("(") ? ` · ${translation}` : ` (${translation})`;
  const title = `${heading} — ${pair}${edition} | DrashX`;
  const description = truncateText(`Read ${heading} in ${pair}${edition}.${excerpt ? ` ${excerpt}` : ""}`, 190);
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

export function publicSitemapPaths(): string[] {
  const paths = new Set(["/", "/browse"]);
  for (const book of publicBooks()) {
    for (const crumb of bookCrumbs(book.slug)) paths.add(crumb.path);
    for (const chapter of book.chapters) paths.add(readPath(book.slug, chapter));
  }
  return [...paths];
}

/** Path segments of every browse page: the index, each collection and book, and each religion's own tree. */
export function browseStaticPaths(): string[][] {
  const paths = new Map<string, string[]>([["", []]]);
  for (const path of publicSitemapPaths()) {
    if (path.startsWith("/browse/")) paths.set(path.slice(8), path.slice(8).split("/"));
  }
  const queue: string[][] = traditions.map(tradition => [tradition.id]);
  for (const path of queue) {
    const view = traditionView(path);
    if (!view || (view.book && !findCatalogBook(view.book.slug)?.chapters.length)) continue;
    paths.set(path.join("/"), path);
    queue.push(...view.options.map(option => option.path));
  }
  return [...paths.values()];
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
  const title = `${heading} — ${chapter.book.languageCode === "en" ? "English" : chapter.original + " & English"} | DrashX`;
  const description = truncateText(`Read ${heading} in ${chapter.book.languageCode === "en" ? "English" : chapter.original + " and English"}. ${excerpt}`, 190);
  return {...chapter, verse, number, heading, path, title, description, excerpt,
    image: `/share/${chapter.book.slug}/${chapter.chapter}/${number}/card.png`,
    chapterPath: chapter.path, crumbs: [...chapter.crumbs, {name: heading, path}]};
}
