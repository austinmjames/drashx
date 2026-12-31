import type { Metadata } from "next";
import { siteSocials } from "./site-socials";
import { siteUrl } from "./site-url";
import { homeShareImage, homeShareAlt } from "./home-share-brand";

/** Public labels are static or positively verified by an anonymous public lookup. */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl()).href;
}

const twitterSite = "@" + new URL(siteSocials.find(s => s.id === "x")!.href).pathname.slice(1);
export function publicMetadata(title: string, description: string, path: string, image = homeShareImage, imageAlt = image === homeShareImage ? homeShareAlt : "DrashX reading preview"): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "DrashX", locale: "en_US", title, description, url,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: { card: "summary_large_image", site: twitterSite, title, description, images: [{ url: imageUrl, alt: imageAlt }] },
  };
}

/** `card` is the page’s own 1200×630 image; without one the DrashX image is used. */
export function noindexPublicMetadata(title: string, description: string, path: string, follow = false, card?: string): Metadata {
  return { ...publicMetadata(title, description, path, card, card && title), robots: { index: false, follow } };
}

export function unavailablePublicMetadata(title = "Content unavailable · DrashX"): Metadata {
  return noindexPublicMetadata(title, "Explore Scripture research and writing on DrashX.", "/");
}
