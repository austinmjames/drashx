import assert from "node:assert/strict";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { GET } from "../app/changelog/rss.xml/route";
import { readFileSync } from "node:fs";
import { publicReleases } from "../data/public-releases";
import { releaseFeedType, renderReleaseFeed } from "../lib/release-rss";
import { siteUrl } from "../lib/site-url";

async function verify() {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), releaseFeedType + "; charset=utf-8");
  assert.equal(response.headers.has("set-cookie"), false);
  const body = await response.text();
  const parser = new XMLParser({ ignoreAttributes: false });
  assert.equal(XMLValidator.validate(body), true);
  const { channel } = parser.parse(body).rss;
  assert.equal(channel["atom:link"]["@_href"], new URL("/changelog/rss.xml", siteUrl()).href);
  const latest = publicReleases[0]?.version ?? "";
  const packageVersion = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;
  assert.equal(packageVersion, latest.replace(/^v/, "") + ".0", "package.json must match the newest public release");
  assert.equal(channel.item.length, publicReleases.length);
  assert.equal(new Set(publicReleases.map(({ version }) => version)).size, publicReleases.length);
  const releases = [...publicReleases].sort((a, b) => b.date.localeCompare(a.date));
  for (const [index, release] of releases.entries()) {
    const entry = channel.item[index];
    assert.match(release.version, /^[a-zA-Z0-9._-]+$/);
    const date = new Date(release.date);
    assert.equal(date.toISOString().slice(0, 10), release.date);
    assert.equal(new Date(entry.pubDate).toISOString().slice(0, 10), release.date);
    assert.equal(entry.link, new URL("/changelog#" + release.version, siteUrl()).href);
    assert.equal(entry.guid["#text"], entry.link);
    assert.equal(entry.title, release.title);
    if ("publishedAt" in release) {
      assert.equal(Date.parse(entry.pubDate), Date.parse(release.publishedAt));
      assert.ok(entry.title.includes(release.version));
      assert.equal(new Intl.DateTimeFormat("en-US", {
        timeZone:"America/Chicago", weekday:"long", hour:"numeric", minute:"2-digit",
      }).format(new Date(entry.pubDate)), "Thursday 12:00 PM");
    }
  }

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
