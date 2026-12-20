// Exercise project settings removal through the real UI over a synthetic membership fixture.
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
    if (entity === "project_members") {
      if (!role) return send([]);
      if (req.method === "DELETE") {
        assert.equal(role, "owner");
        assert.equal(url.searchParams.get("project_id"), "eq.1");
        assert.equal(url.searchParams.get("role"), "neq.owner");
        const target = [...memberships.keys()].find(a=>a !== "owner" && url.searchParams.get("user_id") === "eq."+actors[a]);
        return send(target && memberships.delete(target) ? [{user_id:actors[target]}] : []);
      }
      return send([...memberships.entries()].map(([name, memberRole])=>({role:memberRole, project_id:1, user_id:actors[name]}))
        .filter(row=>!url.searchParams.has("user_id") || url.searchParams.get("user_id")==="eq."+row.user_id));
    }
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
const port = process.env.DRASHX_TEST_PORT ?? "4378";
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

  const owner = await page("owner", 390);
  owner.setDefaultTimeout(15_000);
  const editor = await page("editor", 1280, true);
  editor.setDefaultTimeout(15_000);
  await editor.goto(details + "?tab=people");
  const editorPeople = editor.getByRole("region",{name:"People"});
  await editorPeople.getByText("You",{exact:true}).waitFor();
  assert.equal(await editorPeople.getByText("Manage access",{exact:false}).count(),0);
  await owner.goto(details + "?tab=people");
  const people = owner.getByRole("region",{name:"People"});
  const row = people.getByRole("listitem").filter({has: owner.getByText("Editor",{exact:true}).and(owner.locator("span"))});
  await row.locator("summary").tap();
  const action = row.getByRole("button",{name:/^Remove collaborator/});
  const box = await action.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44);
  await action.tap();
  await owner.locator("[data-action-toast]").filter({hasText:"Collaborator removed."}).waitFor();
  assert.equal(await row.count(),0);
  assert.ok(await people.getByText("Viewer",{exact:true}).and(owner.locator("span")).isVisible());
  await editor.reload();
  await editor.getByRole("heading",{name:"We couldn’t find that page",exact:true}).waitFor();
  assert.equal(await editor.getByRole("heading",{name:project.title,exact:true}).count(),0);
  console.log("Owner removal updated the mobile roster and the former editor lost desktop project access.");
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
