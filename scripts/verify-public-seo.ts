import assert from "node:assert/strict";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { resolveBrowsePath } from "../lib/library";
import { chapterSeo, websiteData } from "../lib/public-seo";
import { publicBooks } from "../lib/scripture";

const urls = sitemap().map(({ url }) => new URL(url));
const paths = urls.map((url) => url.pathname);
assert.equal(new Set(paths).size, paths.length, "sitemap paths must be unique");
assert(paths.includes("/browse/tanakh/torah/genesis"));
assert(paths.includes("/read/matthew/5"));
for (const path of paths.filter((path) => path.startsWith("/browse/"))) {
  assert.notEqual(resolveBrowsePath(path.slice("/browse/".length).split("/")).kind, "missing");
}
assert.equal(paths.filter((path) => path.startsWith("/read/")).length, publicBooks().reduce((n, book) => n + book.chapters.length, 0));

const rules = robots().rules;
const { disallow } = Array.isArray(rules) ? rules[0] : rules;
assert(Array.isArray(disallow) && disallow.includes("/projects") && disallow.includes("/invite"));
assert(!paths.some((path) => Array.isArray(disallow) && disallow.some((privatePath) =>
  path === privatePath || path.startsWith(`${privatePath}/`),
)));

const genesis = chapterSeo("Gen", "01");
assert.equal(genesis?.path, "/read/genesis/1");
assert(genesis?.description.includes("In the beginning"));
assert(genesis?.title.includes("JPS 1917"));
assert(chapterSeo("matthew", 5)?.title.includes("Greek & English (WEB)"));
assert.equal(chapterSeo("genesis", 51), null);
assert.equal(chapterSeo("missing", 1), null);
assert(websiteData().potentialAction.target.urlTemplate.endsWith("/read?q={search_term_string}"));
console.log(`Verified metadata and ${paths.length} public sitemap URLs.`);
