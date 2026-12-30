// The listed research pages are indexable with their content in the first response, their filtered versions are not,
// and books and chapters link to them (#826). Needs a finished build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { indexableResearchPages, indexableResearchPaths, researchLinksFor } from "../lib/indexable-research.ts";

const port = process.env.DRASHX_TEST_PORT ?? "4591", root = "http://127.0.0.1:" + port, site = "https://www.drashx.com", shots = process.env.DRASHX_SHOT_DIR;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: ["ignore", "ignore", "pipe"] });
let browser, log = ""; app.stderr.on("data", chunk => { log += chunk; });
const get = async path => { const answer = await fetch(root + path, { headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }, redirect: "manual" }); return { status: answer.status, robots: answer.headers.get("x-robots-tag"), html: await answer.text() }; };
const meta = html => /<meta name="robots" content="([^"]*)"/.exec(html)?.[1] ?? null;
const visible = html => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
try {
  for (let i = 0; ; i++) { try { if ((await fetch(root + "/browse")).ok) break; } catch {} assert(i < 60, "server starts\n" + log); await sleep(250); }

  const titles = new Set(), descriptions = new Set();
  for (const path of indexableResearchPaths) {
    const { status, robots, html } = await get(path), head = html.slice(0, html.indexOf("</head>"));
    assert.equal(status, 200, path); assert.equal(robots, null, path); assert.equal(meta(html), null, path);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map(m => m[1]), [site + path], path);
    const title = /<title>([^<]*)<\/title>/.exec(head)?.[1], description = /<meta name="description" content="([^"]*)"/.exec(head)?.[1];
    assert(title && !titles.has(title), `${path} title ${title}`); titles.add(title);
    assert(description && description.length >= 50 && !descriptions.has(description), `${path} description ${description}`); descriptions.add(description);
    const text = visible(html); assert(text.length > 700, `${path} has ${text.length} characters of text`);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${path} has one main heading`);
  }
  assert.match(visible((await get("/research/topics/courage")).html), /Joshua 1:9.{0,40}Have not I commanded thee/, "a topic page shows its verses");
  assert(visible((await get("/research/timeline")).html).includes("Destruction") || visible((await get("/research/timeline")).html).includes("destroyed"), "the timeline lists its events");

  for (const path of ["/research/topics?q=faith", "/research/topics?q=zzzz", "/research/topics?collection=quran", "/research/topics/courage?collection=quran", "/research/people-places/person-5c6d5aecd00b1d8225aaf3d0?page=2", "/research/maps?place=place-e8580642996e05d0e06de50b", "/research/timeline?place=place-e8580642996e05d0e06de50b"])
    assert.equal((await get(path)).robots, "noindex, follow", path);
  for (const path of ["/research/topics?group=other", "/research/topics/courage?group=character-and-wisdom"]) { const { robots, html } = await get(path); assert.equal(robots, null, path); assert(html.includes(`<link rel="canonical" href="${site}${path.split("?")[0]}"`), path); }
  for (const path of ["/research/topics/laziness", "/research/people-places", "/research/people-places/person-ec0c981ce18f7e4017f847a1", "/research/passages", "/research/panels", "/research/saved-passages", "/search/concordance"]) assert.match(meta((await get(path)).html) ?? "", /noindex/, path);

  const sitemap = (await get("/sitemap-research.xml")).html;
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]).sort(), indexableResearchPaths.map(path => site + path).sort());
  assert((await get("/sitemap.xml")).html.includes(`${site}/sitemap-research.xml`), "listed in the sitemap index");

  for (const [place, path] of [["genesis/12", "/read/genesis/12"], ["matthew/6", "/read/matthew/6"], ["ruth/1", "/read/ruth/1"], ["genesis", "/browse/tanakh/torah/genesis"], ["philippians", "/browse/new-testament/epistles/philippians"]]) {
    const links = researchLinksFor(place), { status, html } = await get(path); assert(links.length, place);
    assert.equal(status, 200, path);
    for (const link of links) assert(html.includes(`href="${link.href}"`), `${path} links to ${link.name}`);
  }
  console.log(`${indexableResearchPaths.length} research pages, filters, sitemap and links PASS`);

  browser = await chromium.launch({ args: bundled.args, executablePath: process.env.DRASHX_CHROMIUM_PATH || await bundled.executablePath(), headless: true });
  for (const [width, dark] of [[390, false], [768, true], [1280, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: dark ? "dark" : "light", deviceScaleFactor: 2 }), errors = []; page.on("pageerror", error => errors.push(error.message));
    const fits = async path => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${path} fits ${width}`);
    await page.goto(root + "/read/genesis/12"); const row = page.locator("[data-chapter-study]"); await row.waitFor(); await row.locator("summary").focus(); await page.keyboard.press("Enter");
    const link = row.getByRole("link", { name: "Abraham", exact: true }); await link.waitFor(); assert((await link.boundingBox()).height >= 44); await fits("/read/genesis/12");
    if (shots) { await row.scrollIntoViewIfNeeded(); await row.screenshot({ path: `${shots}/research-links-chapter-${width}.png` }); }
    await link.click(); await page.waitForURL(root + indexableResearchPages.find(item => item.name === "Abraham").href); await page.getByRole("heading", { level: 1, name: "Abraham" }).waitFor(); await fits("Abraham");
    await page.goto(root + "/browse/tanakh/torah/genesis"); const section = page.getByRole("region", { name: "Topics, people and places" }); await section.waitFor(); await fits("Genesis");
    if (shots) { await section.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/research-links-book-${width}.png` }); }
    assert.deepEqual(errors, []); await page.close(); console.log(`${width}px ${dark ? "dark" : "light"} PASS`);
  }
} finally { await browser?.close(); app.kill(); }
