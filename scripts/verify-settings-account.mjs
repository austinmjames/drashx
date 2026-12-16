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
    if (path === "/rest/v1/legal_acceptances") {
      return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-15.1" : "2026-12-14.2" })));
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
  for (const width of [390, 1280]) {
    reset();
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768 });
    await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode(session(false))}` }]);
    await page.goto(base + "/settings");
    const account = page.locator("details#account");
    const fields = account.getByLabel("Full name", { exact: true });
    const password = account.getByRole("button", { name: "Change password", exact: true });
    await account.locator("summary").waitFor();
    assert.equal(await fields.isVisible(), false);
    assert.equal(await page.locator("main summary").filter({ hasText: /^Profile$/ }).count(), 0);
    await account.locator("summary").click();
    assert.equal(await fields.inputValue(), "Private Reader");
    assert.ok(await account.getByText(email, { exact: true }).isVisible());
    assert.ok(await password.isVisible());
    await account.locator("summary").click();
    assert.equal(await fields.isVisible(), false);

    // Both menus use the same three actions; the private account form is not a separate menu entry.
    const trigger = page.getByRole("button", { name: /^Account menu for / });
    await trigger.click();
    const dropdown = page.getByRole("dialog", { name: "Profile menu" });
    await dropdown.waitFor();
    assert.deepEqual(await dropdown.getByRole("link").allTextContents(), ["Profile", "Settings"]);
    assert.equal(await dropdown.getByRole("button", { name: "Log out", exact: true }).count(), 1);
    assert.equal(await page.getByRole("button", { name: "Close account menu", exact: true }).count(), width < 768 ? 1 : 0);
    await page.keyboard.press("Escape");
    await dropdown.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(button => document.activeElement === button));
    await trigger.click();
    await dropdown.waitFor();
    if (width < 768) {
      const beforeDismiss = page.url();
      await page.touchscreen.tap(20, 20);
      await dropdown.waitFor({ state: "hidden" });
      assert.equal(page.url(), beforeDismiss);
      await trigger.click();
      await dropdown.waitFor();
    }
    await dropdown.getByRole("link", { name: "Profile", exact: true }).click();
    await page.getByRole("heading", { name: "Profile", exact: true }).waitFor();
    assert.equal(await page.getByLabel("Display name", { exact: true }).inputValue(), "");
    assert.equal(await page.getByText(email, { exact: true }).isVisible(), false);
    assert.equal(await page.getByLabel("Full name", { exact: true }).isVisible(), false);

    if (width < 768) {
      await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Account", exact: true }).tap();
      await page.waitForURL(url => url.pathname === "/settings" && url.searchParams.get("section") === "account");
      await fields.waitFor();
    }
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
    await page.waitForFunction(expected => document.querySelector("details#account input[name=full_name]")?.value === expected, fullName);

    const submitPassword = async (current, next, again) => {
      await account.getByLabel("Current password", { exact: true }).fill(current);
      await account.getByLabel("New password", { exact: true }).fill(next);
      await account.getByLabel("Confirm new password", { exact: true }).fill(again);
      await password.evaluate(button => button.scrollIntoView({ block: "center" }));
      await password.click();
    };
    await submitPassword(oldPassword, newPassword, "Fixture-mismatch-491!");
    await account.getByText("The new passwords don’t match.", { exact: true }).waitFor();
    await page.locator("[data-action-toast][role=alert]").getByText("The new passwords don’t match.", { exact: true }).waitFor();
    assert.deepEqual(credentialChecks, []);
    await submitPassword("not-the-password", newPassword, newPassword);
    await account.getByText(/Your current password could not be verified/).waitFor();
    assert.deepEqual(credentialChecks, ["not-the-password"]);
    assert.equal(passwordUpdates, 0);
    await submitPassword(oldPassword, newPassword, newPassword);
    const passwordPending = account.getByRole("button", { name: "Changing password…", exact: true });
    await passwordPending.waitFor();
    assert.ok(await passwordPending.isDisabled());
    await passwordPending.evaluate(button => button.click());
    await page.getByRole("status").getByText("Password changed.").waitFor();
    assert.equal(passwordUpdates, 1);
    assert.deepEqual(credentialChecks, ["not-the-password", oldPassword]);
    assert.equal(new URL(page.url()).hash, "#password");
    assert.ok(await fields.isVisible());
    await page.close();
    console.log(`Private Account disclosure, profile menu, validation, and password verification passed at ${width}px.`);
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
