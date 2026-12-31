import assert from "node:assert/strict";
import { waveOneGuides } from "../lib/guide-wave-one";
import { guides, guidePath, type GuideBlock, type GuideInline } from "../lib/guides";
import { sitemapEntries } from "../lib/sitemap";

const slugs = ["how-to-write-a-good-commentary", "masoretic-text-vs-septuagint-vs-dead-sea-scrolls", "life-of-herod-jewish-views-modern-scholarship", "catholicism-vs-protestantism", "how-jewish-law-is-formed"];
assert.deepEqual(waveOneGuides.map(g => g.slug), slugs);
const runs = (block: GuideBlock): GuideInline[] => typeof block === "string" ? [{ text: block }] :
  "rich" in block ? block.rich : "richList" in block ? block.richList.flat() :
  "richTable" in block ? [...block.richTable.head.flat(), ...block.richTable.rows.flat(2)] :
  "subheading" in block ? [{ text: block.subheading.title }] : [];
for (const guide of waveOneGuides) {
  assert.equal(guides.filter(g => g.slug === guide.slug).length, 1);
  assert.equal(sitemapEntries("/sitemap-pages.xml").filter(x => x.path === guidePath(guide.slug)).length, 1);
  const content = [...guide.opening, ...guide.sections.flatMap(s => s.body)].flatMap(runs);
  assert(content.map(r => r.text).join(" ").split(/\s+/).length > 500);
  assert(!/pre-publish fact-check checklist|internal link notes|target word count|docs\.google\.com|drive\.google\.com/i.test(JSON.stringify(guide)));
  assert(!guide.start && !guide.sample && !guide.questions.length, "no invented sample, Q&A or start path");
  assert(content.filter(r => r.href).length >= 2, "source links remain visible");
  for (const r of content) if (r.href) assert(/^\/(?!\/)|^https:\/\/[a-z0-9.-]+\//i.test(r.href));
}
const halakhah = waveOneGuides.find(g => g.slug === slugs[4])!;
assert(!/New Testament|Jesus Christ|Christianity|Christian Biblical|Pauline|Gospel|historical-critical/i.test(JSON.stringify(halakhah)));
console.log("AUS-306 exact five guides, sources, Track A and sitemap verified.");
