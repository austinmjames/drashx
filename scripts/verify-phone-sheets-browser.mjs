// Phone sheets keep their title and Close button in view, on short, sideways and right-to-left screens (#498).
// Synthetic data only: `next build` against http://127.0.0.1:4567 first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { documentBody, documentBySlug } from "../lib/legal.ts";
import { reviewedAnalyticsDisclosure as disclosure, reviewedAnalyticsPublication as notice } from "../lib/analytics-policy-manifest.mjs";

const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];

const id = "10000000-0000-4000-8000-000000000001", enc = value => Buffer.from(JSON.stringify(value)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 3600;
const user = { id, email: "sample@example.test", aud: "authenticated", role: "authenticated", created_at: "2026-01-01", app_metadata: {}, user_metadata: {} };
const session = "base64-" + enc({ access_token: [enc({ alg: "HS256" }), enc({ sub: id, exp }), "fixture"].join("."), refresh_token: "fixture", expires_at: exp, user });
const projects = Array.from({ length: 14 }, (_, index) => ({ id: index + 1, slug: `fixture-${index + 1}`, title: `Fixture project ${index + 1}`, owner_id: id, created_at: "2026-01-01" }));
const api = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"), name = url.pathname.split("/").at(-1), signed = !!req.headers.authorization?.includes(".");
  const send = data => { if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null; res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(data)); };
  if (name === "user") return send(user);
  if (name === "profiles") return send([{ id, full_name: "Fixture Account", details_prompted_at: "2026-01-01" }]);
  if (name === "legal_documents") return send(fixturePublication);
  if (name === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].flatMap(slug => ["2026-12-14.2", "2026-12-20.1"].map(version => ({ slug, version }))));
  if (name === "projects") return send(signed ? projects.filter(item => !url.searchParams.has("slug") || url.searchParams.get("slug") === "eq." + item.slug) : []);
  if (name === "project_members") return send(projects.map(item => ({ project_id: item.id, user_id: id, role: "owner", projects: item })));
  if (name === "my_username_status") return send({ handle: "fixture", has_claimed: true, pro: false, can_change: false });
  if (name === "books") return send([{ id: 1, work_id: 1, slug: "joel", title: "Joel", osis_code: "Joel", sort_order: 29, works: { title: "Hebrew Bible", language_code: "he", sort_order: 1 }, chapters: [1, 2, 3, 4].map(number => ({ number })) }]);
  if (name === "chapters") return send([{ id: 1, number: 1 }]);
  if (name === "verses") return send(Array.from({ length: 20 }, (_, index) => ({ id: index + 1, number: index + 1, suffix: "", osis_id: `Joel.1.${index + 1}`, original_text: "בראשית", verse_translations: [{ body: `Sample verse ${index + 1}`, translation_id: 1 }] })));
  if (name === "work_base_translations") return send([{ work_id: 1, translation_id: 1 }]);
  if (name === "translations") return send([{ id: 1, slug: "jps-1917", title: "JPS 1917" }]);
  return send([]);
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT) || 4567, "127.0.0.1"); await once(api, "listening");
const port = "4591", base = "http://127.0.0.1:" + port;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "inherit"] });
let browser;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + "/login")).ok) break; } catch { await sleep(150); } }
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  for (const [width, height, scheme, dir] of [[320, 568, "light", "ltr"], [568, 320, "dark", "ltr"], [390, 700, "dark", "rtl"], [1280, 800, "light", "ltr"]]) {
    const phone = width < 768, context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, colorScheme: scheme, reducedMotion: "reduce", serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const page = await context.newPage(), errors = []; page.setDefaultTimeout(12000); page.on("pageerror", error => errors.push(error.message));
    const visit = async path => { await page.goto(base + path); await sleep(700); if (dir === "rtl") await page.evaluate(() => { document.documentElement.dir = "rtl"; }); };
    /** Opens a sheet, scrolls it to its end, and expects the title and a 44px Close button on screen throughout. */
    const check = async (trigger, name, closeName) => {
      await trigger.click();
      const sheet = page.getByRole("dialog", { name }).filter({ visible: true }), close = sheet.getByRole("button", { name: closeName, exact: true });
      await close.waitFor();
      const seen = async when => {
        const [outer, button] = await Promise.all([sheet.boundingBox(), close.boundingBox()]);
        assert(outer.y >= 0 && outer.y + outer.height <= height + 1 && outer.x >= 0 && outer.x + outer.width <= width, `${name} ${when} leaves the screen ${JSON.stringify(outer)}`);
        assert(button.width >= 44 && button.height >= 44 && button.y >= outer.y - 1 && button.y + button.height <= outer.y + outer.height, `${name} ${when}: Close is out of view ${JSON.stringify({ outer, button })}`);
        assert(await close.evaluate(el => { const box = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); }), `${name} ${when}: Close is covered`);
      };
      await seen("opened");
      const scrolled = await sheet.evaluate(el => { const box = [el, ...el.querySelectorAll("*")].find(node => node.scrollHeight > node.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(node).overflowY)); if (box) box.scrollTop = box.scrollHeight; return box?.scrollTop ?? 0; });
      await sleep(80); await seen("scrolled");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll");
      if (process.env.DRASHX_SHOTS && phone && scrolled) await page.screenshot({ path: `${process.env.DRASHX_SHOTS}/sheet-${String(name).replace(/\W+/g, "-")}-${width}.png` });
      await page.keyboard.press("Escape"); await sheet.waitFor({ state: "hidden" }); await sleep(120);
      assert(await trigger.evaluate(el => el === document.activeElement), `${name}: Escape returns focus`);
      if (phone) { await trigger.click(); await close.waitFor(); await page.mouse.click(width / 2, 4); await sheet.waitFor({ state: "hidden" }); }
      await trigger.click(); await close.click(); await sheet.waitFor({ state: "hidden" }); await sleep(120);
      return scrolled;
    };
    await visit("/read/joel/1");
    const button = (name, exact = true) => page.getByRole("button", { name, exact }).filter({ visible: true }).first();
    const lengths = { options: await check(button("Reader options"), "Reader options", "Close options"), browser: await check(button(/^Choose book and chapter/), /./, "Close book browser") };
    // Signed in, a reading address opens the project editor, so the account sheets are checked elsewhere.
    await context.addCookies([{ name: "sb-127-auth-token", value: session, url: base }]);
    await visit("/projects");
    lengths.projects = await check(page.locator("button[aria-haspopup=dialog][aria-label*=roject]").filter({ visible: true }).first(), "Projects", "Close projects");
    if (phone) { lengths.profile = await check(button("Profile"), "Profile", "Close navigation"); assert(lengths.projects > 0 && lengths.options >= 0, "the long list scrolls under its title"); }
    assert.deepEqual(errors, []);
    console.log(`${width}x${height} ${scheme} ${dir} title and Close stay in view, Escape, scrim and focus PASS`, JSON.stringify(lengths));
    await context.close();
  }
} finally { await browser?.close(); app.kill(); api.close(); }
