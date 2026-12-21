import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Run against the local account fixture with a signed-in test session.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const userId = "00000000-0000-4000-8000-000000000101";
const email = "private-reader@example.test";
const oldPassword = "Fixture-current-159!";
const newPassword = "Fixture-replacement-761!";
let fullName, credentialChecks, passwordUpdates, nameUpdates;
const reset = () => { fullName = "Private Reader"; credentialChecks = []; passwordUpdates = 0; nameUpdates = 0; };
reset();
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const expires = Math.floor(Date.now() / 1000) + 3600;
const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
const session = verified => ({
  access_token: [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: userId, exp: expires, aud: "authenticated", verified }), "fixture"].join("."),
  refresh_token: "fixture", expires_in: 3600, expires_at: expires, token_type: "bearer",
  user: { id: userId, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" },
});
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {};
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  try {
    if (path === "/auth/v1/token") {
      assert.equal(body.email, email);
      credentialChecks.push(body.password);
      await wait(600);
      if (body.password !== oldPassword) return send({ error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
      return send(session(true));
    }
    if (path === "/auth/v1/user") {
      if (req.method === "PUT" && body.password) {
        const auth = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url"));
        assert.equal(auth.verified, true, "Must verify the current credential before writing a new password");
        assert.equal(body.current_password, oldPassword);
        assert.equal(body.password, newPassword);
        passwordUpdates++;
      }
      return send(session(false).user);
    }
    if (path === "/rest/v1/profiles") {
      if (req.method === "POST" && typeof body.full_name === "string") {
        assert.equal(body.id, userId);
        assert.equal(body.public_name, undefined);
        nameUpdates++;
        await wait(700);
        fullName = body.full_name;
        return send(null, 201);
      }
      return send([{ id: userId, full_name: fullName, details_prompted_at: "2026-01-01", reader_prefs: null }]);
    }
    if (path === "/rest/v1/legal_documents") return send(fixturePublication);
    if (path === "/rest/v1/legal_acceptances") {
      return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    }
    return send([]);
  } catch (error) {
    console.error(error);
    return send({ message: "Unexpected fixture request" }, 500);
  }
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4299";
const base = `http://127.0.0.1:${port}`;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_NEXT ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: {
    ...process.env, NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fixture.address().port}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
  },
  stdio: ["ignore", "inherit", "inherit"],
});

let browser;
try {
  let started = false;
  for (let attempt = 0; attempt < 100 && !started; attempt++) {
    try { started = (await fetch(base, { signal: AbortSignal.timeout(20000) })).ok; }
    catch { await new Promise(resolve => setTimeout(resolve, 200)); }
  }
  assert.ok(started, "Local Next server not ready");
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
    args: bundled.args,
  });
  for (const width of [320, 390, 1280]) {
    reset();
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768 });
    await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode(session(false))}` }]);
    await page.goto(base + "/settings");
    const account = page.locator("#account");
    const fields = account.getByLabel("Full name", { exact: true });
    const security=page.locator("#security");
    const password = security.getByRole("button", { name: "Change password", exact: true });
    await fields.waitFor();
    assert.equal(await fields.inputValue(), "Private Reader");
    assert.ok(await account.getByText(email, { exact: true }).isVisible());
    assert.equal(await password.isVisible(),false);
    const tabs=page.getByRole("tablist",{name:"Settings sections"});
    assert.equal(await tabs.getByRole("tab").count(),4);
    await page.waitForFunction(width=>document.querySelector('[role=tablist][aria-label="Settings sections"]')?.getAttribute("aria-orientation")===(width>=1024?"vertical":"horizontal"),width);
    if(width>=1024){const l=await tabs.boundingBox(),r=await page.getByRole("tabpanel",{name:"Account",exact:true}).boundingBox();assert(l&&r&&l.x+l.width<r.x);}
    await tabs.getByRole("tab",{name:"Security"}).click();assert.ok(await password.isVisible());assert.equal(await fields.isVisible(),false);
    await tabs.getByRole("tab",{name:"Account"}).click();
    await fields.fill("Unsaved local name");
    await tabs.getByRole("tab",{name:"Help"}).click();
    assert.equal(await fields.isVisible(),false);
    await tabs.getByRole("tab",{name:"Account"}).click();
    assert.equal(await fields.inputValue(),"Unsaved local name");
    await fields.fill("Private Reader");
    assert.equal(await page.getByRole("main").getByRole("button",{name:"Log out",exact:true}).count(),1);
    // On touch screens the nav is suppressed while an input has keyboard focus.
    await fields.blur();
    const workspace=page.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});
    if(width<1280) await workspace.getByRole("button",{name:"More"}).click();
    const nav=width<1280?page.getByRole("navigation",{name:"More navigation"}):workspace;
    await nav.getByRole("link",{name:"Profile",exact:true}).click();
    await page.getByText(/Private preview/).waitFor();
    await page.getByRole("link",{name:"Edit",exact:true}).click();
    await page.getByRole("heading", { name: "Profile", exact: true }).waitFor();
    assert.equal(await page.getByLabel("Display name", { exact: true }).inputValue(), "");
    assert.equal(await page.getByText(email, { exact: true }).isVisible(), false);
    assert.equal(await page.getByLabel("Full name", { exact: true }).isVisible(), false);

    await page.goto(base + "/account?error=name&unsafe=discarded");
    await page.waitForURL(url => url.pathname === "/settings" && url.searchParams.get("section") === "account");
    assert.equal(new URL(page.url()).searchParams.has("unsafe"), false);
    await account.getByText("Enter your full name.", { exact: true }).waitFor();

    await fields.fill("   ");
    await account.getByRole("button", { name: "Save full name" }).click();
    await page.locator("[data-action-toast][role=alert]").getByText("Enter your full name.", { exact: true }).waitFor();
    await account.getByText("Enter your full name.", { exact: true }).waitFor();
    assert.equal(fullName, "Private Reader");
    await fields.fill("Updated Private Reader");
    await account.getByRole("button", { name: "Save full name" }).click();
    const namePending = account.getByRole("button", { name: "Saving name…", exact: true });
    await namePending.waitFor();
    assert.ok(await namePending.isDisabled());
    await namePending.evaluate(button => button.click());
    await page.getByRole("status").getByText("Full name saved.").waitFor();
    assert.equal(nameUpdates, 1);
    assert.equal(fullName, "Updated Private Reader");
    await page.waitForFunction(expected => document.querySelector("#account input[name=full_name]")?.value === expected, fullName);

    await tabs.getByRole("tab",{name:"Security"}).click();
    const submitPassword = async (current, next, again) => {
      await security.getByLabel("Current password", { exact: true }).fill(current);
      await security.getByLabel("New password", { exact: true }).fill(next);
      await security.getByLabel("Confirm new password", { exact: true }).fill(again);
      await password.evaluate(button => button.scrollIntoView({ block: "center" }));
      await password.click();
    };
    await submitPassword(oldPassword, newPassword, "Fixture-mismatch-491!");
    await security.getByText("The new passwords don’t match.", { exact: true }).waitFor();
    await page.locator("[data-action-toast][role=alert]").getByText("The new passwords don’t match.", { exact: true }).waitFor();
    assert.deepEqual(credentialChecks, []);
    await submitPassword("not-the-password", newPassword, newPassword);
    await security.getByText(/Your current password could not be verified/).waitFor();
    assert.deepEqual(credentialChecks, ["not-the-password"]);
    assert.equal(passwordUpdates, 0);
    await submitPassword(oldPassword, newPassword, newPassword);
    const passwordPending = security.getByRole("button", { name: "Changing password…", exact: true });
    await passwordPending.waitFor();
    assert.ok(await passwordPending.isDisabled());
    await passwordPending.evaluate(button => button.click());
    await page.getByRole("status").getByText("Password changed.").waitFor();
    assert.equal(passwordUpdates, 1);
    assert.deepEqual(credentialChecks, ["not-the-password", oldPassword]);
    assert.equal(new URL(page.url()).hash, "#password");
    assert.equal(await fields.isVisible(),false);
    await tabs.getByRole("tab",{name:"Account"}).click();assert.ok(await fields.isVisible());
    await page.close();
    console.log(`Private Account segments, profile menu, validation, and password verification passed at ${width}px.`);
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
