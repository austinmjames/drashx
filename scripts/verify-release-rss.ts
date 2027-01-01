import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { GET } from "../app/changelog/rss.xml/route";
import { publicReleases } from "../data/public-releases";
import { releaseFeedType, renderReleaseFeed } from "../lib/release-rss";
import { siteUrl } from "../lib/site-url";

/** The day in Chicago, where releases are dated: a late one is already the next day in UTC. */
const chicagoDay = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
/** Releases already in people's feed readers. Weekly Wednesdays are the plan, not a rule for these. */
const announced = new Map([["v0.5", "2026-12-17T18:00:00Z"], ["v0.6", "2026-12-25T23:52:29Z"], ["v1.0.0", "2026-12-27T20:15:00Z"], ["v1.0.12", "2026-12-30T18:00:15Z"]]);

async function verify() {
  // Build metadata and the public weekly manifest are separate from deployment tags.
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version, "root lock version must match package metadata");
  assert.equal(lock.packages[""].version, pkg.version, "lock package version must match package metadata");
  assert.equal(chicagoDay(new Date("2027-01-07T03:30:00Z")), "2027-01-06");
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), releaseFeedType + "; charset=utf-8");
  assert.equal(response.headers.has("set-cookie"), false);
  const body = await response.text();
  const parser = new XMLParser({ ignoreAttributes: false });
  assert.equal(XMLValidator.validate(body), true);
  const { channel } = parser.parse(body).rss;
  assert.equal(channel["atom:link"]["@_href"], new URL("/changelog/rss.xml", siteUrl()).href);
  assert.equal(channel.item.length, publicReleases.length);
  assert.equal(new Set(publicReleases.map(({ version }) => version)).size, publicReleases.length);
  const releases = [...publicReleases].sort((a, b) => b.date.localeCompare(a.date));
  for (const [index, release] of releases.entries()) {
    const entry = channel.item[index];
    assert.match(release.version, /^[a-zA-Z0-9._-]+$/);
    const date = new Date(release.date);
    assert.equal(date.toISOString().slice(0, 10), release.date);
    assert.equal(entry.link, new URL("/changelog#" + release.version, siteUrl()).href);
    assert.equal(entry.guid["#text"], entry.link);
    assert.equal(entry.title, release.title);
    if ("publishedAt" in release) {
      assert.equal(Date.parse(entry.pubDate), Date.parse(release.publishedAt));
      assert.ok(entry.title.includes(release.version));
      assert.equal(chicagoDay(new Date(entry.pubDate)), release.date);
      assert.equal(release.publishedAt, announced.get(release.version) ?? release.publishedAt);
    } else assert.equal(new Date(entry.pubDate).toISOString().slice(0, 10), release.date);
  }

  for (const version of announced.keys()) assert.ok(releases.some((release) => release.version === version && "publishedAt" in release));

  const fixture = {
    version: "unpublished-fixture",
    date: "2029-12-16",
    title: "Hebrew & English <test> 😀",
    summary: "A < B & C\u0000",
    highlights: ['Literal "tags" <aside> remain text.'],
  };
  const candidate = renderReleaseFeed([...publicReleases].reverse(), "https://example.com");
  assert.equal(parser.parse(candidate).rss.channel.item[0].title, releases[0].title);
  const updated = renderReleaseFeed([...publicReleases, fixture], "https://example.com");
  assert.equal(XMLValidator.validate(updated), true);
  assert.equal(parser.parse(updated).rss.channel.item[0].title, fixture.title);
  assert.ok(updated.includes("&amp;lt;aside&amp;gt;"));
  assert.ok(!updated.includes("\u0000"));
  assert.ok(!body.includes(fixture.version));
  console.log("Public RSS passes route, XML, chronological ordering, stable links, and copy-escaping checks.");
}

void verify();
