import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import robots from "../app/robots";
import { sitemapEntries, sitemapFiles, sitemapIndexResponse, sitemapResponse } from "../lib/sitemap";
import { LEGAL_DOCUMENTS } from "../lib/legal";
import { resolveBrowsePath } from "../lib/library";
import { chapterSeo, homeTitle, homeDescription, homeShareImage, homeShareAlt, publicMetadata, organizationData, websiteData } from "../lib/public-seo";
import { publicBooks } from "../lib/scripture";

const groups = sitemapFiles.map(file => sitemapEntries(file));
for (const entries of groups) {
  assert(entries.length > 0 && entries.length <= 1000, "every sitemap file has a valid URL count");
  assert(entries.every(({ lastmod }) => !Number.isNaN(Date.parse(lastmod))));
}
const paths = groups.flat().map(({ path }) => path);
for (const path of ["/for/authors", "/for/translators", "/for/readers", "/pricing", "/help/user-guide", "/help/keyboard-shortcuts", "/read/sections", ...LEGAL_DOCUMENTS.map(doc => `/legal/${doc.slug}`)]) {
  assert(paths.includes(path), "missing public route " + path);
}
assert.equal(sitemapIndexResponse().headers.get("Content-Type"), "application/xml; charset=utf-8");
for (const file of sitemapFiles) assert.equal(sitemapResponse(file).status, 200);
assert.equal(new Set(paths).size, paths.length, "sitemap paths must be unique");
assert(paths.includes("/browse/tanakh/torah/genesis"));
assert(paths.includes("/read/matthew/5"));
for (const path of paths.filter((path) => path.startsWith("/browse/"))) {
  assert.notEqual(resolveBrowsePath(path.slice("/browse/".length).split("/")).kind, "missing");
}
assert.equal(paths.filter((path) => /^\/read\/[^/]+\/\d+$/.test(path)).length, publicBooks().reduce((n, book) => n + book.chapters.length, 0));

const rules = robots().rules;
const { disallow } = Array.isArray(rules) ? rules[0] : rules;
assert(Array.isArray(disallow) && disallow.includes("/projects/") && disallow.includes("/invite/"));
const blocked = (url: string) => disallow.some(rule => rule.endsWith("$") ? url === rule.slice(0, -1) : url.startsWith(rule));
assert(!paths.some(blocked), "sitemap pages must be crawlable under actual robots prefix rules");
for (const url of ["/p", "/p/example", "/p?x=y", "/admin", "/admin/support", "/profile/view", "/review?mode=mentions"]) assert(blocked(url), url);
for (const url of ["/pricing", "/people/sample", "/apple-icon.png", "/login", "/register"]) assert(!blocked(url), url);


const home=publicMetadata(homeTitle,homeDescription,"/",homeShareImage,homeShareAlt);
assert.match(homeTitle,/Bible Research.*Commentary/);
assert.match(homeDescription,/original-language and English/);
assert.match(homeDescription,/commentary.*print-ready manuscripts/);
assert.match(homeShareImage,/home-v3\.png$/);
assert.equal(home.openGraph?.title,homeTitle);
assert.equal(home.twitter?.description,homeDescription);
assert.match(homeShareAlt,/Turn your biblical notes into publishable books/);
const image=readFileSync("public"+homeShareImage);
assert.equal(image.subarray(1,4).toString(),"PNG");
assert.equal(image.readUInt32BE(16),1200);
assert.equal(image.readUInt32BE(20),630);
assert.equal(chapterSeo("genesis",1)?.image,"/share/genesis/1/card.png");

const genesis = chapterSeo("Gen", "01");
assert.equal(genesis?.path, "/read/genesis/1");
assert(genesis?.description.includes("In the beginning"));
assert(genesis?.title.includes("JPS 1917"));
assert(chapterSeo("matthew", 5)?.title.includes("Greek & English (WEB)"));
assert.equal(chapterSeo("genesis", 51), null);
assert.equal(chapterSeo("missing", 1), null);
assert.equal(organizationData()["@type"], "Organization");
assert.deepEqual(organizationData().sameAs, ["https://x.com/MyDrashX", "https://discord.gg/336rnYwdDz"]);
assert.equal(websiteData()["@type"], "WebSite");
assert.equal("potentialAction" in websiteData(), false, "do not advertise a retired search box");
console.log(`Verified metadata and ${paths.length} public sitemap URLs.`);
