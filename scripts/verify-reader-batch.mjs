// Local fixture for the commentary card and project translation release.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const editor = "00000000-0000-4000-8000-000000000811";
const viewer = "00000000-0000-4000-8000-000000000822";
const project = { id: 9, slug: "reader-fixture", title: "Reader fixture", owner_id: editor, created_at: "2026-01-01" };
const user = id => ({ id, email: "reader@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function session(id) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const access = [enc({ alg: "HS256", typ: "JWT" }), enc({ exp: expires, sub: id }), "fixture"].join(".");
  return "base64-" + enc({ access_token: access, refresh_token: "fixture", expires_at: expires, user: user(id) });
}
const notes = [
  { id: 101, title: " ", end_verse_id: 2, body: "**Fresh insight.** " + "This note has enough ordinary text to wrap beyond eight preview lines. ".repeat(55) + "{{fn:1}}", commentary_footnotes: [{ sort_order: 1, body: "Test footnote" }] },
  { id: 102, title: "A short note", body: "No expansion necessary.", commentary_footnotes: [] },
].map(note => ({ ...note, verse_id: 1, author_id: editor, kind: "lemma", body_doc: null, project_commentary_discussions: [] }));
const moves = [];
let reject = false;
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost");
  let id;
  try { id = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch {}
  const role = id === editor ? "owner" : id === viewer ? "viewer" : null;
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  switch (path.pathname.split("/").at(-1)) {
    case "user": return role ? send(user(id)) : send({ message: "Sign in required" }, 401);
    case "profiles": return send(role ? [{ id, full_name: role, details_prompted_at: "2026-01-01" }] : []);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-15.1" : "2026-12-14.2" })));
    case "projects": return send(role ? [project] : []);
    case "project_members": await sleep(450); return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis" }]);
    case "chapters": return send([{ id: 1, number: 1 }]);
    case "verses": return send(Array.from({ length: 31 }, (_, i) => ({ id: i + 1, number: i + 1, osis_id: "Gen.1." + (i + 1), original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }] })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    case "work_base_translations": return send([{ translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    case "commentaries": return send(role ? notes : []);
    case "studio_move_commentary": {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const data = JSON.parse(Buffer.concat(chunks));
      moves.push(data);
      const from = notes.findIndex(note => note.id === data.p_entry), to = from + data.p_delta;
      await sleep(200);
      if (reject || role !== "owner" || data.p_project !== project.id || data.p_verse !== 1 || !notes[to]) return send({ message: "Move not saved" }, 400);
      [notes[from], notes[to]] = [notes[to], notes[from]];
      return send(null);
    }
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4356", base = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(15_000) })).ok; } catch { await sleep(200); }
  }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()), args: bundled.args });
  for (const [width, id, colorScheme] of [[375, editor, "light"], [390, editor, "dark"], [1280, viewer, "dark"], [1280, editor, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, isMobile: width < 768, colorScheme, reducedMotion: "reduce" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const open = async () => {
      if (width < 768) await page.locator("dialog.studio-commentary-sheet h2[id]").waitFor({ state: "attached" });
      await page.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true }).click();
    };
    await page.goto(base + "/projects/" + project.slug + "/commentary/genesis/1?v=1", { waitUntil: "commit" });
    const loading = page.getByRole("status", { name: "Loading the project reader" });
    await loading.waitFor();
    assert.equal(await loading.getAttribute("aria-busy"), "true");
    const placeholder = loading.locator("[data-project-commentary-placeholder]");
    const loadingBox = await placeholder.boundingBox();
    assert.equal(Boolean(loadingBox), width >= 768);
    const animation = await loading.locator(".skeleton-bar").first().evaluate(el => getComputedStyle(el).animationName);
    assert.equal(animation, "none");
    await loading.waitFor({ state: "hidden" });
    if (loadingBox) {
      const liveBox = await page.getByRole("complementary", { name: "Commentary panel" }).boundingBox();
      assert.ok(Math.abs(liveBox.x - loadingBox.x) < 1 && Math.abs(liveBox.width - loadingBox.width) < 1);
    }
    await page.locator('[id="Gen.1.1"]').getByRole("note", { name: "Edited translation" }).waitFor();
    assert.equal(await page.locator('[id="Gen.1.2"] [data-edited-translation]').count(), 0);
    const header = page.locator("header").first();
    const search = header.getByRole("combobox", { name: "Jump to a passage" });
    const projectMenu = page.getByRole("button", { name: /Project menu/ }).filter({visible:true});
    const sticky = page.locator("[data-reader-sticky-header]");
    const books = sticky.getByRole("button", { name: /^Choose book and chapter: .+ 1$/ });
    assert.equal(await sticky.getByRole("button",{name:/View articles for/}).count(),1);assert.equal(await sticky.getByRole("link",{name:/Add article to/}).count(),0);
    for (const button of [projectMenu, books]) {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
    }
    const horizontalOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(await horizontalOverflow() <= 0);
    await search.fill("genesis");
    const searchGeometry = await search.evaluate(node => ({
      leading: node.getBoundingClientRect().left - node.previousElementSibling.getBoundingClientRect().right,
      trailing: node.parentElement.querySelector("button").getBoundingClientRect().left - node.getBoundingClientRect().right,
      focus: getComputedStyle(node.parentElement).borderColor,
    }));
    assert.ok(searchGeometry.leading >= 4 && searchGeometry.trailing >= 4, JSON.stringify(searchGeometry));
    await page.keyboard.press("ArrowDown");
    assert.ok(await search.getAttribute("aria-activedescendant"));
    await page.keyboard.press("Escape");
    await projectMenu.focus();
    await page.keyboard.press("Enter");
    const projectsPanel = page.getByRole("dialog", { name: "Projects" });
    await projectsPanel.waitFor();
    const details = projectsPanel.getByRole("link", { name: "View details for Reader fixture" });
    assert.equal(await details.getAttribute("href"), "/projects/reader-fixture");
    assert.ok((await details.boundingBox()).width >= 44);
    await page.keyboard.press("Escape");
    assert.ok(await projectMenu.evaluate(node => node === document.activeElement));
    await books.click();
    const browserPanel = page.getByRole("dialog", { name: "Genesis", exact: true });
    await browserPanel.waitFor();
    const currentChapter = browserPanel.getByRole("button", { name: "Chapter 1", exact: true });
    assert.equal(await currentChapter.getAttribute("aria-current"), "location");
    await page.keyboard.press("Escape");
    assert.ok(await books.evaluate(node => node === document.activeElement));
    if (width < 768) {
      const read = page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Read", exact: true });
      await read.tap();
      await page.getByRole("dialog", { name: "All texts" }).getByRole("button", { name: "Tanakh" }).waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Read");
    }
    if (process.env.DRASHX_AUDIT_SHOTS) await page.screenshot({ path: `/tmp/reader-audit-${width}-${colorScheme}.png` });
    await open();
    const card = page.locator("#commentary-101:visible");
    const short = page.locator("#commentary-102:visible");
    assert.ok(await horizontalOverflow() <= 0);
    const options = card.getByRole("button", { name: "Commentary options", exact: true });
    if (id === editor) {
      assert.ok((await options.boundingBox()).width >= 44);
      if (width < 768) await options.tap(); else await options.press("Enter");
      const actions = card.getByRole("dialog", { name: "Commentary actions" });
      await actions.getByRole("button", { name: "Edit commentary", exact: true }).waitFor();
      const box = await actions.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
      await page.keyboard.press("Escape");
      await actions.waitFor({ state: "hidden" });
      assert.ok(await options.evaluate(node => node === document.activeElement));
      if (width < 768) assert.ok(await page.locator("dialog.studio-commentary-sheet[open]").isVisible());
    } else assert.equal(await options.count(), 0);
    if (process.env.DRASHX_AUDIT_SHOTS) await page.screenshot({ path: `/tmp/commentary-audit-${width}-${colorScheme}-${id === editor ? "editor" : "viewer"}.png` });
    const preview = card.locator("[data-commentary-preview]");
    await preview.waitFor();
    assert.equal(await preview.evaluate(el => el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)), 8);
    assert.equal(await card.getByRole("heading").count(), 0);
    assert.equal(await card.getByText("Verses 1–2").count(), 1);
    assert.equal(await card.getByRole("link", { name: "Footnote 1" }).count(), 0);
    assert.equal(await short.getByRole("button", { name: "View more" }).count(), 0);
    await card.getByRole("button", { name: "View more" }).click();
    await card.getByRole("link", { name: "Footnote 1" }).waitFor();
    assert.equal(await card.locator("strong", { hasText: "Fresh insight." }).count(), 1);
    await card.getByRole("button", { name: "View less" }).click();
    await preview.waitFor();
    if (id === editor) {
      const up = card.getByRole("button", { name: "Move commentary up" }), down = card.getByRole("button", { name: "Move commentary down" });
      assert.ok(await (notes[0].id === 101 ? up : down).isDisabled());
      const direction = notes[0].id === 101 ? down : up;
      await direction.press("Enter");
      await page.getByText("Commentary order saved.", { exact: true }).waitFor();
      assert.equal(moves.at(-1).p_entry, 101);
      const persisted = notes.map(item => String(item.id));
      await page.reload();
      await open();
      await card.waitFor();
      const ordered = () => page.locator("[data-commentary-order-item]:visible").evaluateAll(elements => elements.map(element => element.dataset.commentaryOrderItem));
      assert.deepEqual(await ordered(), persisted);
      reject = true;
      await (notes[0].id === 101 ? down : up).click();
      await page.getByRole("alert").filter({ hasText: /could not be saved/ }).waitFor();
      assert.deepEqual(await ordered(), persisted);
      reject = false;
    } else assert.equal(await card.getByRole("button", { name: /Move commentary/ }).count(), 0);
    await context.clearCookies();
    await page.goto(base + "/read/genesis/1");
    await page.locator('[id="Gen.1.1"]').waitFor();
    assert.equal(await page.locator("[data-edited-translation]").count(), 0);
    console.log(width + "px " + (id === editor ? "editor" : "viewer") + " verified");
    await context.close();
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }
