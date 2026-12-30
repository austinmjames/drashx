import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import robots from "../app/robots";
import { sitemapEntries, sitemapFiles, sitemapIndexResponse, sitemapResponse } from "../lib/sitemap";
import { guidePath, guides } from "../lib/guides";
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
for (const path of ["/features", "/for/authors", "/for/translators", "/for/readers", "/guides", ...guides.map(guide => guidePath(guide.slug)), "/pricing", "/help/user-guide", "/help/keyboard-shortcuts", "/read/sections", ...LEGAL_DOCUMENTS.map(doc => `/legal/${doc.slug}`)]) {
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
assert.equal(homeTitle,"DrashX | Turn Scripture Notes into Books");
assert.equal(homeDescription,"Write commentary verse by verse, collaborate with others, and prepare your book for print. Explore the sample book without an account.");
assert.match(homeShareImage,/home-v6\.png$/);
assert.equal(home.openGraph?.title,homeTitle);
assert.equal(home.twitter?.description,homeDescription);
assert.equal(homeShareAlt,"Turn the notes in your margins into a book. Write. Collaborate. Print.");
assert.equal(readFileSync("public/share/home-v4.png").readUInt32BE(16),1200,"old home image remains available");
const image=readFileSync("public"+homeShareImage);
assert.equal(image.subarray(1,4).toString(),"PNG");
assert.equal(image.readUInt32BE(16),1200);
assert.equal(image.readUInt32BE(20),630);
assert.equal(chapterSeo("genesis",1)?.image,"/share/genesis/1/card.png");

const marketing = publicMetadata("Pricing · DrashX", "Compare plans", "/pricing");
assert.equal(marketing.twitter?.site, "@MyDrashX");
assert.equal((marketing.openGraph?.images as {url:string}[])[0].url,"https://www.drashx.com/share/home-v6.png");
assert.equal(marketing.alternates?.canonical,"https://www.drashx.com/pricing");
const bom=publicBooks().find(book=>book.work==="book-of-mormon");
assert(bom);
const bomInfo=chapterSeo(bom.slug,bom.chapters[0]);
assert.equal((bomInfo?.title.match(/1920 edition/g)||[]).length,1);
const quran=publicBooks().find(book=>book.work==="quran");
assert(quran);
const quranInfo=chapterSeo(quran.slug,quran.chapters[0]);
assert(!quranInfo?.title.includes("(ClearQuran ("));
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
