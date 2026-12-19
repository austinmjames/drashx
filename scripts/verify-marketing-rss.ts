import assert from "node:assert/strict";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { GET } from "../app/feed.xml/route";
import { GET as releaseGET } from "../app/changelog/rss.xml/route";
import { publicMarketing } from "../data/public-marketing";
import { renderMarketingFeed, type MarketingItem } from "../lib/marketing-rss";
import { siteUrl } from "../lib/site-url";

const parser = new XMLParser({ ignoreAttributes: false, isArray: (name) => name === "item" });
const parse = (xml: string) => {
  assert.equal(XMLValidator.validate(xml), true);
  return parser.parse(xml).rss.channel;
};

async function verify() {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/rss+xml; charset=utf-8");
  assert.equal(response.headers.get("cache-control"), "public, max-age=300");
  assert.equal(response.headers.has("set-cookie"), false);
  const channel = parse(await response.text());
  assert.equal(channel.title, "DrashX Marketing");
  assert.equal(channel["atom:link"]["@_href"], new URL("/feed.xml", siteUrl()).href);
  assert.equal(channel.item.length, publicMarketing.length);
  assert.equal(channel.item[0].link, new URL("/", siteUrl()).href);
  assert.equal(channel.item[0].guid["#text"], "urn:drashx:marketing:" + publicMarketing[0].id);
  assert.equal(channel.item[0].guid["@_isPermaLink"], "false");
  assert.equal(Date.parse(channel.item[0].pubDate), Date.parse(publicMarketing[0].publishedAt));
  const releases = parse(await releaseGET().text());
  assert.equal(releases.title, "DrashX Changelog");
  assert.ok(releases.item.every((entry: {link: string}) => new URL(entry.link).pathname === "/changelog"));
  const starter = publicMarketing[0];
  const fixture = renderMarketingFeed([
    starter,
    { ...starter, id: "newer", publishedAt: "2030-01-01T12:00:00Z", title: "Hebrew & English", description: "<b>Literal</b> & עברית\u0000" },
    { ...starter, id: "newer", publishedAt: "2029-01-01T12:00:00Z", title: "Duplicate" },
    { ...starter, id: "reject-path", destination: "/projects/private" as MarketingItem["destination"] },
    { ...starter, id: "reject-prototype", destination: "__proto__" as MarketingItem["destination"] },
    { ...starter, id: "reject-date", publishedAt: "not-a-date" },
  ], "https://example.com");
  const items = parse(fixture).item;
  assert.deepEqual(items.map((item: {title: string}) => item.title), ["Hebrew & English", starter.title]);
  assert.equal(items[0].description, "&lt;b&gt;Literal&lt;/b&gt; &amp; עברית");
  assert.ok(!fixture.includes("projects/private") && !fixture.includes("\u0000"));
  console.log("Marketing RSS passes XML, canonical links, separate release feed, stable IDs and public data checks.");
}

void verify();
