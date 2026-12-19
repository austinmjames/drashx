import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = new URL(process.env.DRASHX_AUTHOR_TEST_URL ?? "http://127.0.0.1:4398");
assert.equal(base.hostname, "127.0.0.1", "Use an optimized local app bound to the isolated staging DB");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, "https://ireicugbjtmeqgajccoa.supabase.co");
const fixturePath = "/projects/qa-own-posts-240/commentary/matthew/1";
const writer = "qa-writer@drashx-staging.example.invalid", contributor = "qa-own-post-240@drashx-staging.example.invalid";
const key = String(Date.now());
const browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
async function openFixture(width, email, password) {
  assert.ok(email.endsWith(".invalid") && password);
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 768, isMobile: width < 768 });
  const page = await context.newPage();
  await page.goto(new URL("/login?next=" + encodeURIComponent(fixturePath), base).href);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(u => u.pathname === fixturePath);
  await page.getByRole("button", { name: "Open commentary for Matthew 1:1", exact: true }).click();
  const card = (name) => page.locator('article[id^="commentary-"]').filter({ has: page.getByRole("heading", { name, exact: true }) });
  const mine = card("Collaborator QA note"), theirs = card("Owner QA note");
  await mine.waitFor();
  await theirs.waitFor();
  return { context, page, mine, theirs };
}
try {
  const collab = await openFixture(390, contributor, process.env.DRASHX_CONTRIBUTOR_PASS);
  assert.equal(await collab.theirs.getByRole("button", { name: "Commentary options" }).count(), 0, "Viewer must not have edit controls on the owner note");
  assert.equal(await collab.page.getByRole("button", { name: "Add commentary", exact: true }).count(), 0, "Viewer must not gain posting rights");
  await collab.mine.getByRole("button", { name: "Commentary options" }).click();
  await collab.mine.getByRole("button", { name: "Edit commentary", exact: true }).click();
  await collab.mine.locator("[contenteditable=true]").fill("Collaborator saved " + key);
  await collab.mine.getByRole("button", { name: "Save commentary", exact: true }).click();
  await collab.mine.getByText("Collaborator saved " + key, { exact: true }).waitFor();
  await collab.mine.locator('summary[aria-label="Replies (2)"]').click();
  const mineReply = collab.mine.locator("li").filter({ hasText: /Collaborator QA reply|Collaborator reply saved|Admin confirmed reply/ });
  const otherReply = collab.mine.locator("li").filter({ hasText: "Owner QA reply" });
  assert.equal(await otherReply.locator('summary[aria-label="Edit reply"]').count(), 0);
  await mineReply.locator('summary[aria-label="Edit reply"]').click();
  await mineReply.getByRole("textbox", { name: "Reply text" }).fill("Collaborator reply saved " + key);
  await mineReply.getByRole("button", { name: "Save reply", exact: true }).click();
  await mineReply.locator("p").filter({ hasText: "Collaborator reply saved " + key }).waitFor();
  await collab.context.close();

  const owner = await openFixture(1280, writer, process.env.DRASHX_WRITER_PASS);
  await owner.mine.getByText("Collaborator saved " + key, { exact: true }).waitFor();
  await owner.mine.getByRole("button", { name: "Commentary options" }).click();
  await owner.mine.getByRole("button", { name: "Edit commentary", exact: true }).click();
  let warning = owner.page.getByRole("dialog", { name: "Edit someone else’s commentary?" });
  await warning.waitFor();
  await warning.getByRole("button", { name: "Cancel", exact: true }).focus();
  await warning.getByRole("button", { name: "Cancel", exact: true }).press("Escape");
  await warning.waitFor({ state: "hidden" });
  await owner.mine.getByText("Collaborator saved " + key, { exact: true }).waitFor();
  assert.equal(await owner.mine.locator("[contenteditable=true]").count(), 0);
  await owner.mine.getByRole("button", { name: "Commentary options" }).click();
  await owner.mine.getByRole("button", { name: "Edit commentary", exact: true }).click();
  warning = owner.page.getByRole("dialog", { name: "Edit someone else’s commentary?" });
  assert.ok(await warning.getByRole("button", { name: "Cancel", exact: true }).evaluate(el => document.activeElement === el));
  await warning.getByRole("button", { name: "Continue editing", exact: true }).click();
  await owner.mine.locator("[contenteditable=true]").fill("Admin confirmed commentary " + key);
  await owner.mine.getByRole("button", { name: "Save commentary", exact: true }).click();
  await owner.mine.getByText("Admin confirmed commentary " + key, { exact: true }).waitFor();

  await owner.mine.locator('summary[aria-label="Replies (2)"]').click();
  let foreignReply = owner.mine.locator("li").filter({ hasText: "Collaborator reply saved " + key });
  await foreignReply.locator('summary[aria-label="Edit reply"]').click();
  warning = owner.page.getByRole("dialog", { name: "Edit someone else’s reply?" });
  await warning.getByRole("button", { name: "Cancel", exact: true }).click();
  await warning.waitFor({ state: "hidden" });
  assert.equal(await foreignReply.getByRole("textbox", { name: "Reply text" }).isVisible(), false);
  await foreignReply.locator('summary[aria-label="Edit reply"]').click();
  await warning.getByRole("button", { name: "Continue editing", exact: true }).click();
  await foreignReply.getByRole("textbox", { name: "Reply text" }).fill("Admin confirmed reply " + key);
  await foreignReply.getByRole("button", { name: "Save reply", exact: true }).click();
  await owner.mine.locator("li p").filter({ hasText: "Admin confirmed reply " + key }).waitFor();

  await owner.theirs.getByRole("button", { name: "Commentary options" }).click();
  await owner.theirs.getByRole("button", { name: "Edit commentary", exact: true }).click();
  await owner.theirs.locator("[contenteditable=true]").waitFor();
  assert.equal(await owner.page.getByRole("dialog", { name: "Edit someone else’s commentary?" }).count(), 0);
  console.log("390px collaborator saved own text; 1280px admin canceled and confirmed edits to other authors’ commentary and replies; no warning for admin’s own post.");
} finally {
  await browser.close();
}
