// Uses disposable project, auth and invite fixtures with the real Next pages/actions.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const actors = {
  owner: "00000000-0000-4000-8000-000000000101",
  editor: "00000000-0000-4000-8000-000000000102",
  viewer: "00000000-0000-4000-8000-000000000103",
  invitee: "00000000-0000-4000-8000-000000000104",
  outsider: "00000000-0000-4000-8000-000000000105",
};
const project = { id: 1, slug: "fixture-project", title: "Fixture Project", description: "Fixture description", owner_id: actors.owner, created_at: "2026-12-13T12:00:00Z" };
const memberships = new Map([["owner", "owner"], ["editor", "editor"], ["viewer", "viewer"]]);
const progress = {
  commentaries: 6, unresolvedReplies: 2,
  books: [
    { id: 1, slug: "genesis", title: "Genesis", work: "tanakh", chapter: 1, total: 100, covered: 27, translated: 13 },
    { id: 2, slug: "matthew", title: "Matthew", work: "nt", chapter: 1, total: 33, covered: 0, translated: 0 },
  ],
};
const pending = [];
const writes = { title: 0, description: 0, invite: 0, revoke: 0 };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const email = actor => `${actor}@example.test`;
const token = actor => {
  const access_token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: actors[actor], exp, actor }), "fixture"].join(".");
  return `base64-${encode({ access_token, refresh_token: "fixture", expires_at: exp, token_type: "bearer" })}`;
};

const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const entity = url.pathname.split("/").at(-1);
  let actor;
  try { actor = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).actor; } catch {}
  const role = memberships.get(actor);
  async function read() {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks));
  }
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  try {
    if (entity === "user") return send({ id: actors[actor], email: email(actor), aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
    if (entity === "profiles") return send([{ id: actors[actor], full_name: "Fixture collaborator", details_prompted_at: "2026-01-01", reader_prefs: null }]);
    if (entity === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-15.1" : "2026-12-14.2" })));
    if (entity === "project_members") return send(role ? [{ role, project_id: 1, user_id: actors[actor] }] : []);
    if (entity === "project_progress") { assert.ok(role); return send(progress); }
    if (entity === "projects") {
      if (!role) return send([]);
      if (req.method !== "PATCH") return send([project]);
      const update = await read();
      const field = Object.keys(update)[0];
      assert.ok(role === "owner" || role === "editor");
      assert.ok(["title", "description"].includes(field));
      assert.equal(url.searchParams.get("id"), "eq.1");
      writes[field]++;
      await wait(750);
      if (update.title === "Cannot save") return send({ code: "XX000", message: "Fixture rejected the save" }, 500);
      Object.assign(project, update);
      return send([{ id: 1 }]);
    }
    if (entity === "project_invites") {
      assert.equal(role, "owner");
      if (req.method === "POST") {
        const input = await read();
        assert.equal(input.project_id, 1); assert.equal(input.invited_by, actors.owner);
        writes.invite++;
        await wait(750);
        if (pending.some(invite => invite.email === input.email)) return send({ code: "23505", message: "Duplicate invite" }, 409);
        const id = pending.length + 1;
        pending.push({ ...input, id, token: `fixture-token-${id}`, expires_at: "2027-01-01T00:00:00Z" });
        return send([{ id }]);
      }
      if (req.method === "DELETE") {
        writes.revoke++;
        await wait(750);
        assert.equal(url.searchParams.get("accepted_at"), "is.null");
        assert.equal(url.searchParams.get("project_id"), "eq.1");
        const index = pending.findIndex(invite => url.searchParams.get("id") === `eq.${invite.id}`);
        return send(index < 0 ? [] : pending.splice(index, 1).map(invite => ({ id: invite.id })));
      }
      return send(pending);
    }
    if (entity === "accept_project_invite") {
      const { p_token } = await read();
      const index = pending.findIndex(invite => invite.token === p_token && invite.email === email(actor));
      if (index < 0) return send({ message: "Fixture invite not valid for this account" }, 400);
      const [accepted] = pending.splice(index, 1);
      memberships.set(actor, accepted.role);
      return send(1);
    }
    return send([]);
  } catch (error) {
    console.error(error);
    return send({ message: String(error) }, 500);
  }
});
fixture.listen(0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4403";
const base = `http://127.0.0.1:${port}`;
const details = base + "/projects/fixture-project";
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_NEXT ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fixture.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100 && !ready; attempt++) {
    try { ready = (await fetch(base + "/robots.txt", { signal: AbortSignal.timeout(5000) })).ok; }
    catch { await wait(180); }
  }
  assert.ok(ready, "Local fixture server started");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()), args: bundled.args });
  const page = async (actor, width, dark = false) => {
    const tab = await browser.newPage({ viewport: { width, height: 850 }, colorScheme: dark ? "dark" : "light", hasTouch: width < 500, isMobile: width < 500 });
    if (actor) await tab.context().addCookies([{ name: "sb-127-auth-token", value: token(actor), url: base }]);
    return tab;
  };
  const toast = (tab, text) => tab.locator("[data-action-toast]").filter({ hasText: text });
  const submit = async (tab, label, busy) => {
    await tab.getByRole("button", { name: label, exact: true }).click();
    const control = tab.getByRole("button", { name: busy, exact: true });
    await control.waitFor({ timeout: 3000 });
    assert.ok(await control.isDisabled());
    assert.equal(await control.getAttribute("aria-busy"), "true");
    await control.evaluate(el => el.click());
  };
  const book = (tab, slug) => tab.locator(`a[href="/projects/fixture-project/commentary/${slug}/1"]`).filter({ hasText: "verses" });
  const phone = await page("owner", 390);
  await phone.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async value => { if (value.endsWith("-2")) throw new Error("Clipboard unavailable"); window.fixtureClipboard = value; } },
  }));
  await phone.goto(details);
  await phone.getByRole("heading", { name: "Project progress" }).waitFor();
  assert.match(await phone.locator("section[aria-labelledby=project-progress] dl").innerText(), /Translation complete\s+9.7%\s+13 \/ 133 verses edited/);
  await phone.getByText("Book coverage", { exact: true }).tap();
  assert.match(await book(phone, "genesis").innerText(), /27% commentary\s+13% translation/);
  assert.match(await book(phone, "matthew").innerText(), /0% commentary\s+0% translation/);
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert.equal(await phone.locator('a[href="/projects/fixture-project/export"]').isVisible(), false, "Desktop-only export should not show on phone");
  await phone.getByText("Rename project", { exact: true }).tap();
  await phone.getByLabel("Project name", { exact: true }).fill("Cannot save");
  await submit(phone, "Save name", "Saving name…");
  await toast(phone, "The change could not be saved. Try again.").waitFor();
  await phone.waitForFunction(() => !new URLSearchParams(location.search).has("saveFailed"));
  assert.equal(new URL(phone.url()).searchParams.get("error"), "save");
  await phone.reload();
  await phone.getByRole("main").getByText("The change could not be saved. Try again.", { exact: true }).waitFor();
  assert.equal(await phone.locator("[data-action-toast]").count(), 0);
  await phone.getByLabel("Project name", { exact: true }).fill("Updated Project");
  await submit(phone, "Save name", "Saving name…");
  await toast(phone, "Project renamed.").waitFor();
  assert.equal(new URL(phone.url()).pathname, "/projects/fixture-project");
  await phone.getByRole("button", { name: "Project menu, current: Updated Project" }).waitFor();
  await phone.getByText("Invite collaborators", { exact: true }).tap();
  const invite = async address => {
    await phone.getByLabel("Email", { exact: true }).fill(address);
    await phone.getByRole("combobox", { name: "Access", exact: true }).selectOption("editor");
    await submit(phone, "Create link", "Creating link…");
  };
  await invite(email("invitee"));
  await toast(phone, "Invite link created.").waitFor();
  assert.ok(!phone.url().includes("fixture-token"));
  await phone.getByRole("button", { name: "Copy invite link for invitee@example.test" }).tap();
  await toast(phone, "Invite link copied.").waitFor();
  const firstLink = await phone.evaluate(() => window.fixtureClipboard);
  assert.equal(firstLink, base + "/invite/fixture-token-1");
  await invite(email("invitee"));
  await toast(phone, "already has a pending invite").waitFor();
  await invite("spare@example.test");
  await phone.getByRole("button", { name: "Copy invite link for spare@example.test" }).tap();
  assert.equal(await phone.getByLabel("Invite link", { exact: true }).inputValue(), base + "/invite/fixture-token-2");
  await submit(phone, "Revoke invite for spare@example.test", "Revoking invite…");
  await toast(phone, "Invite revoked.").waitFor();
  assert.equal(await phone.getByRole("button", { name: "Revoke invite for spare@example.test" }).count(), 0);
  const guest = await page(null, 390);
  await guest.goto(firstLink);
  assert.equal(await guest.getByRole("main").getByRole("link", { name: "Log in", exact: true }).getAttribute("href"), "/login?next=%2Finvite%2Ffixture-token-1");
  await guest.goto(details);
  await guest.waitForURL(url => url.pathname === "/login");
  const outsider = await page("outsider", 390);
  await outsider.goto(details);
  await outsider.getByText("This page could not be found.", { exact: true }).waitFor();
  assert.equal(await outsider.getByRole("heading", { name: "Project progress" }).count(), 0);
  const invitee = await page("invitee", 1280, true);
  await invitee.goto(firstLink);
  await invitee.waitForURL(details);
  await invitee.getByRole("heading", { name: "Updated Project", exact: true }).waitFor();
  assert.ok(await invitee.getByText("Rename project", { exact: true }).isVisible());
  assert.equal(await invitee.getByText("Invite collaborators", { exact: true }).count(), 0);
  assert.ok(await invitee.locator('a[href="/projects/fixture-project/export"]').isVisible());
  await invitee.locator("textarea[name=description]").fill("Updated description");
  await submit(invitee, "Save description", "Saving description…");
  await toast(invitee, "Description saved.").waitFor();
  const viewer = await page("viewer", 1280, true);
  await viewer.goto(details);
  await viewer.getByRole("heading", { name: "Project progress" }).waitFor();
  assert.equal(await viewer.getByText("Rename project", { exact: true }).count(), 0);
  assert.equal(await viewer.getByText("Invite collaborators", { exact: true }).count(), 0);
  assert.equal(await viewer.getByRole("button", { name: "Save description", exact: true }).count(), 0);
  assert.deepEqual(writes, { title: 2, description: 1, invite: 3, revoke: 1 });
  console.log("Project Details, progress, no duplicate saves, access checks, and the mobile invite lifecycle passed at 390px and 1280px.");
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
