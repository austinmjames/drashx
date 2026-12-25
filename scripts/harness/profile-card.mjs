// The shared profile card in every state: one row of actions, 44px targets, and Block where it is allowed (#652).
// Run: CHROMIUM_PATH=<chromium> node scripts/harness/profile-card.mjs [screenshot-dir]
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROMIUM_PATH, shots = process.argv[2];
if (!executablePath) throw new Error("Set CHROMIUM_PATH.");
const root = resolve(import.meta.dirname, "../.."), out = mkdtempSync(join(tmpdir(), "drashx-card-"));
// The two server actions answer from the page, which plays the database.
const actions = { name: "actions", setup(b) {
  b.onLoad({ filter: /app\/actions\/identity-card\.ts$/ }, () => ({ loader: "js", contents: `
    export async function readIdentityCard(){const card={...window.card};await window.wait;if(window.broken)throw Error("Synthetic failure");return card}
    export async function changeIdentityCard(handle,kind,value){window.changes.push([kind,value]);
      if(kind==="follow")window.card={...window.card,following:value};
      else window.card={...window.card,blockedByMe:value,following:false,canFollow:!value,profileAccessible:!value,messageHref:value?null:window.message};
      const {messageHref,guest,...rest}=window.card;return rest}` }));
} };
const result = await build({ plugins: [actions], entryPoints: [join(root, "scripts/harness/profile-card-entry.tsx")], bundle: true, metafile: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "error" });
const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
const sources = Object.keys(result.metafile.inputs).filter(path => !path.includes("node_modules") && /\.tsx?$/u.test(path));
writeFileSync(join(out, "app.css"), compiler.build(new Scanner({}).scanFiles(sources.map(path => ({ content: readFileSync(resolve(path), "utf8"), extension: "tsx" })))));
writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script>');

const person = { username: "fixture-person", name: "Fixture Person", status: "", avatar: null, image: null, profileAccessible: true, self: false, sharedProjects: 1, following: false, mutual: false, canFollow: true, canBlock: true, blockedByMe: false, guest: false, messageHref: null };
const states = {
  eligible: [person, ["View profile", "Follow", "More profile actions"], ["Block", "Report via email"]],
  following: [{ ...person, following: true }, ["View profile", "Unfollow", "More profile actions"], ["Block", "Report via email"]],
  message: [{ ...person, following: true, messageHref: "/messages/new?to=fixture-person" }, ["View profile", "Unfollow", "Message", "More profile actions"], ["Block", "Report via email"]],
  blocked: [{ ...person, canFollow: false, profileAccessible: false, blockedByMe: true, sharedProjects: null }, ["More profile actions"], ["Unblock"]],
  private: [{ ...person, profileAccessible: false }, ["Follow", "More profile actions"], ["Block"]],
  denied: [{ ...person, canFollow: false, canBlock: false }, ["View profile", "More profile actions"], ["Report via email"]],
  guest: [{ ...person, guest: true, canFollow: false, canBlock: false, sharedProjects: null }, ["View profile", "Sign in to follow @fixture-person", "More profile actions"], ["Report via email"]],
  self: [{ ...person, self: true, canFollow: false, canBlock: false, sharedProjects: null }, ["View profile"], null],
};
const named = element => element.evaluateAll(all => all.map(item => item.getAttribute("aria-label") ?? item.textContent.trim()));
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
try {
  await Promise.all([320, 390, 600, 1280].map(async width => {
    for (const scheme of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const [state, [card, row, menu]] of Object.entries(states)) {
      const at = `${width} ${scheme} ${dir} ${state}`, page = await browser.newPage({ viewport: { width, height: 700 } }), errors = [];
      page.setDefaultTimeout(5000); page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(value => { window.card = value; window.message = value.messageHref; window.changes = []; }, card);
      await page.goto(pathToFileURL(join(out, "index.html")).href);
      await page.evaluate(([dark, dir]) => { document.documentElement.classList.toggle("dark", dark); document.documentElement.dir = dir; }, [scheme === "dark", dir]);
      await page.getByRole("button", { name: /^Open profile card/ }).click();
      const dialog = page.getByRole("dialog", { name: "Profile card" }), actionsRow = dialog.locator("[data-profile-card-actions]"), controls = actionsRow.locator("a,button");
      await dialog.getByText("Fixture Person", { exact: true }).waitFor();
      assert.deepEqual(await named(controls), row, at);
      const boxes = await controls.evaluateAll(all => all.map(item => { const { top, width, height } = item.getBoundingClientRect(); return { top, width, height, icons: item.querySelectorAll("svg").length }; }));
      assert(boxes.every(box => box.top === boxes[0].top), `${at}: the actions wrap`);
      assert(boxes.every(box => box.width >= 44 && box.height >= 44 && box.icons === 1), `${at}: a target is under 44px, or has two icons`);
      const fits = () => dialog.evaluate(element => element.scrollWidth <= element.clientWidth && [...element.querySelectorAll("[data-profile-card-actions]")].every(item => item.scrollWidth <= item.clientWidth));
      assert(await fits(), `${at}: overflow ${JSON.stringify(await actionsRow.evaluate(item=>[item.scrollWidth,item.clientWidth]))} ${boxes.map(box=>box.width)}`);
      if (menu) {
        const more = dialog.getByRole("button", { name: "More profile actions" }); await more.click(); assert.equal(await more.getAttribute("aria-expanded"), "true");
        assert.deepEqual(await named(dialog.locator("[data-profile-card-more] > *")), menu, at); assert(await fits(), `${at}: overflow with More open`);
      }
      if (shots && dir === "ltr") await page.screenshot({ path: join(shots, `profile-card-${width}-${scheme}-${state}.png`) });
      if (state === "message") {
        await dialog.getByRole("button", { name: "Block", exact: true }).click(); assert.deepEqual(await page.evaluate(() => window.changes), [], "blocked without asking");
        await page.getByRole("button", { name: "Block account", exact: true }).click(); await dialog.getByText("Blocked", { exact: true }).waitFor(); assert.deepEqual(await named(controls), ["More profile actions"], at);
        await dialog.getByRole("button", { name: "More profile actions" }).click(); await dialog.getByRole("button", { name: "Unblock", exact: true }).click();
        await dialog.getByRole("link", { name: "Message", exact: true }).waitFor(); assert.deepEqual(await page.evaluate(() => window.changes), [["block", true], ["block", false]]);
        await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" }); assert(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.startsWith("Open profile card")));
      }
      if (state === "eligible") {
        // Blocked, but the card cannot be read again: the block still shows, with no error.
        await page.evaluate(() => { window.broken = true; }); const block = dialog.getByRole("button", { name: "Block", exact: true });
        await block.click(); await page.getByRole("button", { name: "Block account", exact: true }).click(); await dialog.getByText("Blocked", { exact: true }).waitFor(); assert.equal(await dialog.getByRole("alert").count(), 0);
        // An answer for a card that was closed meanwhile is dropped, and the next card is not replaced by it.
        await page.evaluate(() => { window.broken = false; window.wait = new Promise(done => { window.release = done; }); });
        await dialog.getByRole("button", { name: "More profile actions" }).click(); await dialog.getByRole("button", { name: "Unblock", exact: true }).click();
        await page.waitForFunction(() => window.changes.length === 2); await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
        await page.evaluate(() => { window.card = { ...window.card, name: "Next person" }; const { release } = window; window.wait = null; window.early = release; });
        await page.getByRole("button", { name: /^Open profile card/ }).click(); await dialog.getByText("Next person", { exact: true }).waitFor();
        await page.evaluate(() => window.early()); await page.waitForTimeout(150); assert(await dialog.getByText("Next person", { exact: true }).isVisible(), `${at}: an old answer replaced the open card`);
      }
      assert.deepEqual(errors, [], at); await page.close();
    }
    console.log(`${width}: profile card, 8 states, light and dark, both directions PASS`);
  }));
} finally { await browser.close(); }
