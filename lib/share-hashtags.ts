import { publicShareHashtag } from "./public-work-sharing";

/** A share link stores two hashtags; the share sheet only writes them into the text, so it allows more. */
export const STORED_HASHTAG_LIMIT = 2;
export const SHARE_HASHTAG_LIMIT = 8;
export const HASHTAG_LENGTH = 40;

/** Adds what was typed, without spaces or symbols. The same word in other capitals is the same hashtag, and #drashx is always there. */
export function withHashtags(tags: readonly string[], typed: string, limit: number): string[] {
  const next = [...tags];
  for (const part of typed.split(",")) {
    const tag = publicShareHashtag(part)?.slice(1);
    if (tag && next.length < limit && ![...next, "drashx"].some(other => other.toLowerCase() === tag.toLowerCase())) next.push(tag);
  }
  return next;
}
/** The same for hashtags saved with a share link, whether suggested or typed. The database takes letters, numbers and
 * underscores only, so vowel points and accents that stand alone are left out. */
export const withStoredHashtags = (tags: readonly string[], typed: string) => withHashtags(tags, typed.normalize("NFKC").replace(/\p{M}/gu, ""), STORED_HASHTAG_LIMIT);
