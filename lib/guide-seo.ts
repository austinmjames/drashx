import type { Guide } from "./guides";
import { guidePath } from "./guides";
import { absoluteUrl, publicMetadata } from "./public-page-metadata";

export const guideHubTitle = "Writing and research guides";
export const guideHubDescription = "Guides to writing Scripture commentary, researching textual traditions and religious history, and turning study notes into printed books.";
export const guideImagePath = (slug: string) => `/share/guides/${slug}/card.png`;

export function guideMetadata(guide: Guide) {
  const metadata = publicMetadata(guide.metaTitle, guide.description, guidePath(guide.slug), guideImagePath(guide.slug), guide.title);
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article" as const, publishedTime: guide.published, modifiedTime: guide.published, authors: ["DrashX"] } };
}

export function guideArticleData(guide: Guide) {
  return { "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.description, datePublished: guide.published, dateModified: guide.published, inLanguage: "en", mainEntityOfPage: absoluteUrl(guidePath(guide.slug)), image: absoluteUrl(guideImagePath(guide.slug)), author: { "@type": "Organization", name: "DrashX", url: absoluteUrl("/") }, publisher: { "@type": "Organization", name: "DrashX", url: absoluteUrl("/") } };
}
