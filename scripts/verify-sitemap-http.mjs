// Smoke-test the real production route handlers on a local server.
import assert from "node:assert/strict";
import { XMLParser } from "fast-xml-parser";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
const expectedOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.drashx.com";
const parse = new XMLParser({ ignoreAttributes: false });
const xml = async (path, node) => {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("content-type"), /^application\/xml\b/);
  const document = parse.parse(await response.text())[node];
  assert.equal(document["@_xmlns"], "http://www.sitemaps.org/schemas/sitemap/0.9", path);
  return document;
};
const index = await xml("/sitemap.xml", "sitemapindex");
assert.equal(index.sitemap.length, 3);
const visited = new Set();
for (const { loc } of index.sitemap) {
  const url = new URL(loc);
  assert.equal(url.origin, new URL(expectedOrigin).origin);
  const entries = (await xml(url.pathname, "urlset")).url;
  assert.ok(entries.length <= 1000, `Oversized sitemap ${url.pathname}`);
  for (const { loc: entry, lastmod } of entries) {
    const target = new URL(entry);
    assert.equal(target.origin, url.origin);
    assert.equal(target.search, "");
    assert.equal(target.hash, "");
    assert.match(lastmod, /^\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?$/);
    assert.ok(!visited.has(target.pathname), `Duplicate ${target.pathname}`);
    visited.add(target.pathname);
  }
}
assert.ok(visited.has("/read/genesis/1") && visited.has("/read/revelation/22"));
assert.ok(visited.has("/legal/privacy") && visited.has("/pricing") && visited.has("/read/sections"));
assert.ok(![...visited].some(path => /^\/(login|register|profile|people|projects|account|settings|invite|auth|api)(\/|$)/.test(path) || path === "/legal/accept"));
const robots = await (await fetch(base + "/robots.txt")).text();
assert.ok(robots.includes("Sitemap: " + new URL("/sitemap.xml", expectedOrigin).href));
console.log(`Verified the sitemap index and ${visited.size} unique current public canonical URLs.`);
