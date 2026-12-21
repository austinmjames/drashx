import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyDraft, type PublishedProfile } from "../lib/public-profile";
import { personData, profileSeo, publicMetadata, unpublishedProfileMetadata } from "../lib/public-seo";
import { sitemapEntries } from "../lib/sitemap";

const published: PublishedProfile = {
  public_name: "Rachel Cohen",
  handle: "rachel-cohen",
  bio: "Reading Genesis with a focus on narrative structure.",
  status: "",
  image_data: null,
  author_url: "https://example.test/rachel",
  organization_name: "",
  organization_url: "",
  religion: "",
  denomination: "",
  project_titles: [],
  interests: [],
  primary_language: "",
};

const seo = profileSeo(published);
assert(seo);
assert.equal(seo.title, "Rachel Cohen · DrashX");
assert.equal(seo.path, "/people/rachel-cohen");
assert.equal(seo.description, published.bio);
assert.equal(profileSeo({ ...published, handle: "Invalid" }), null);
assert.equal(profileSeo({ ...published, public_name: "   " }), null);
assert.match(profileSeo({ ...published, bio: "  " })!.description, /Rachel Cohen/);

const metadata = publicMetadata(seo.title, seo.description, seo.path);
assert.equal(metadata.alternates?.canonical, "https://www.drashx.com/people/rachel-cohen");
assert.equal(metadata.openGraph?.title, seo.title);
assert.equal(metadata.twitter && "card" in metadata.twitter ? metadata.twitter.card : null, "summary_large_image");

const hidden = unpublishedProfileMetadata();
assert.deepEqual(hidden.robots, { index: false, follow: true });

const person = personData(published);
assert(person);
assert.equal(person["@type"], "Person");
assert.equal(person.name, "Rachel Cohen");
assert.equal(person.url, "https://www.drashx.com/people/rachel-cohen");
assert.deepEqual(person.sameAs, ["https://example.test/rachel"]);
assert.equal("image" in person, false);
assert.equal(personData({ ...published, handle: null }), null);

const page = readFileSync(new URL("../app/people/[handle]/page.tsx", import.meta.url), "utf8");
assert.match(page, /generateMetadata/);
assert.match(page, /index: true/);
assert.doesNotMatch(page, /export const metadata/);
assert.match(page, /JsonLd/);

const sitemapPaths = sitemapEntries("/sitemap-pages.xml").map(({ path }) => path);
assert.equal(sitemapPaths.some((path) => path.startsWith("/people/")), false, "profile URLs stay out of the sitemap until a public listing exists");
assert.equal(emptyDraft.published, false);
console.log("Verified public profile titles, cards, Person JSON-LD, and unpublished noindex.");
