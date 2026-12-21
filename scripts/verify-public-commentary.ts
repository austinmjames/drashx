import assert from "node:assert/strict";
import {
  commentaryExcerpt,
  isPublishedCommentary,
  parsePublishedCommentaryRoute,
  publishedCommentaryJsonLd,
  publishedCommentaryPath,
  publishedCommentarySeo,
  publishedCommentarySlug,
} from "../lib/public-commentary";

assert.equal(publishedCommentarySlug("commentary", 12), "note-12");
assert.equal(publishedCommentaryPath("genesis-notes", "genesis", 1, "note-12"), "/commentary/genesis-notes/genesis/1/note-12");
assert.deepEqual(parsePublishedCommentaryRoute("genesis-notes", "genesis", "1", "note-12"), {
  project: "genesis-notes", book: "genesis", chapter: 1, slug: "note-12",
});
assert.equal(parsePublishedCommentaryRoute("Genesis", "genesis", "1", "note-12"), null);
assert.equal(parsePublishedCommentaryRoute("genesis-notes", "genesis", "0", "note-12"), null);

const page = {
  project_slug: "genesis-notes",
  project_title: "Genesis notes",
  book_slug: "genesis",
  chapter: 1,
  slug: "note-12",
  kind: "commentary" as const,
  title: "Light",
  body: "The first word is light.",
  reference: "Genesis 1",
  author_name: "Public Author",
  published_at: "2026-12-21T16:00:00.000Z",
  updated_at: "2026-12-21T16:05:00.000Z",
};
assert(isPublishedCommentary(page));
assert(!isPublishedCommentary({ ...page, body: 1 }));
const seo = publishedCommentarySeo(page);
assert.equal(seo.title, "Light — Genesis 1 | DrashX");
assert.equal(seo.path, "/commentary/genesis-notes/genesis/1/note-12");
assert.equal(seo.image, "/commentary/genesis-notes/genesis/1/note-12/card.png");
const json = publishedCommentaryJsonLd(page, "https://www.drashx.com" + seo.path);
assert.equal(json["@type"], "CreativeWork");
assert.equal(json.datePublished, page.published_at);
assert.deepEqual(json.author, { "@type": "Person", name: "Public Author" });
assert.equal(commentaryExcerpt("one two three", 7), "one two…");
console.log("Verified public commentary paths, metadata, and structured data.");
