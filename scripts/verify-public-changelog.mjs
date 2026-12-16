import assert from "node:assert/strict";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:31993";
const request = path => fetch(base + path, { headers: {"user-agent":"Googlebot"} });
const response = await request("/changelog");
assert.equal(response.status, 200);
assert.doesNotMatch(response.headers.get("x-robots-tag") ?? "", /noindex/);
const html = await response.text();
assert.match(html, /<title>Changelog \| DrashX<\/title>/);
assert.match(html, /rel="canonical" href="https:\/\/www\.drashx\.com\/changelog"/);
assert.match(html, /property="og:image" content="[^"]*\/changelog\/opengraph-image/);
assert.match(html, /<time[^>]*datetime="2026-12-15"/i);
assert.match(html, /v0\.3/);
assert.doesNotMatch(html, /v0\.4|GrokBot|Prepared for release|supabase\/migrations/i);
const image = await request("/changelog/opengraph-image");
assert.equal(image.status, 200);
assert.match(image.headers.get("content-type") ?? "", /image\/png/);
assert.match(await (await request("/sitemap-pages.xml")).text(), /www\.drashx\.com\/changelog<\/loc>/);
if (process.env.GOOGLE_SITE_VERIFICATION) {
  assert((await (await request("/")).text()).includes(`name="google-site-verification" content="${process.env.GOOGLE_SITE_VERIFICATION}"`));
}
const browser = await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
try {
  for (const [width,colorScheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]) {
    const context=await browser.newContext({viewport:{width,height:900},colorScheme});
    const page=await context.newPage();
    await page.goto(base + "/");
    const footer=page.getByRole("navigation",{name:"Footer"});
    const link=footer.getByRole("link",{name:"Changelog",exact:true});
    assert.ok((await link.boundingBox()).height>=44);
    await link.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("heading",{name:"What’s new in DrashX",exact:true}).waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await context.close();
  }
} finally {await browser.close();}
console.log("Public changelog HTML, sitemap, OG image, responsive keyboard navigation and optional verification-token marker passed.");
