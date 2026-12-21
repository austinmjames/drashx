export type PublishedCommentary = {
  project_slug: string;
  project_title: string;
  book_slug: string;
  chapter: number;
  slug: string;
  kind: "commentary" | "introduction";
  title: string;
  body: string;
  reference: string;
  author_name: string | null;
  published_at: string;
  updated_at: string;
};

export type PublishedCommentaryLink = {
  href: string;
  title: string;
  reference: string;
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const bookPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function publishedCommentarySlug(kind: "commentary" | "introduction", sourceId: number) {
  return `${kind === "commentary" ? "note" : "intro"}-${sourceId}`;
}

export function publishedCommentaryPath(projectSlug: string, bookSlug: string, chapter: number, slug: string) {
  return `/commentary/${encodeURIComponent(projectSlug)}/${encodeURIComponent(bookSlug)}/${chapter}/${encodeURIComponent(slug)}`;
}

export function parsePublishedCommentaryRoute(project: string, book: string, chapter: string, slug: string) {
  const number = Number(chapter);
  if (!slugPattern.test(project) || !bookPattern.test(book) || !slugPattern.test(slug)) return null;
  if (!Number.isInteger(number) || number < 1 || number > 200) return null;
  return { project, book, chapter: number, slug };
}

export function isPublishedCommentary(value: unknown): value is PublishedCommentary {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.project_slug === "string" && typeof row.project_title === "string"
    && typeof row.book_slug === "string" && typeof row.chapter === "number"
    && typeof row.slug === "string" && (row.kind === "commentary" || row.kind === "introduction")
    && typeof row.title === "string" && typeof row.body === "string" && typeof row.reference === "string"
    && (row.author_name === null || typeof row.author_name === "string")
    && typeof row.published_at === "string" && typeof row.updated_at === "string";
}

export function publishedCommentarySeo(page: PublishedCommentary) {
  const path = publishedCommentaryPath(page.project_slug, page.book_slug, page.chapter, page.slug);
  const title = `${page.title} — ${page.reference} | DrashX`;
  const description = page.body.replace(/\s+/g, " ").trim().slice(0, 180) || `${page.title} on ${page.reference}.`;
  return { path, title, description, image: `${path}/card.png` };
}

export function publishedCommentaryJsonLd(page: PublishedCommentary, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": page.kind === "introduction" ? "Article" : "CreativeWork",
    headline: page.title,
    name: page.title,
    description: publishedCommentarySeo(page).description,
    url,
    datePublished: page.published_at,
    dateModified: page.updated_at,
    author: page.author_name ? { "@type": "Person", name: page.author_name } : { "@type": "Organization", name: page.project_title },
    isPartOf: { "@type": "CreativeWork", name: page.project_title },
  };
}

export function commentaryExcerpt(body: string, limit = 140) {
  const text = body.replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > 40 ? cut.slice(0, boundary) : cut).trim()}…`;
}
