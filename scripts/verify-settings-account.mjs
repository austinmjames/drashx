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
import { readFileSync } from "node:fs";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const userId = "00000000-0000-4000-8000-000000000101";
const email = "private-reader@example.test";
const oldPassword = "Fixture-current-159!";
const newPassword = "Fixture-replacement-761!";
let fullName, revision, credentialChecks, passwordUpdates, nameUpdates;
const reset = () => { fullName = "Private Reader"; revision = "2026-01-01T00:00:00.000Z"; credentialChecks = []; passwordUpdates = 0; nameUpdates = 0; };
reset();
// Every optional section switched on, as an administrator with connections, a block and a referral link sees it.
const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const relationshipRetries=process.env.DRASHX_RELATIONSHIP_RETRY_QA==="1";
const full = relationshipRetries || process.env.DRASHX_SETTINGS_SECTIONS_ONLY === "1", person = n => "00000000-0000-4000-8000-00000000020" + n;
let retryCalls={follow:0,block:0};
const fullReplies = {
  my_follow_management_available: true, my_follow_counts: [{ followers: 3, following: 2 }],
  my_following_profiles: [{ followed_id: person(1), followed_at: "2026-12-01", handle: "miriam-reads", public_name: "Miriam of the Long Study Name", mutual: true }, { followed_id: person(2), followed_at: "2026-12-02", handle: null, public_name: null, mutual: false }],
  my_account_referrals: { code: "0123456789abcdef0123456789abcdef", confirmed_referrals: 2, earned_months: 1, prompt_enabled: false },
  my_message_settings: { audience: "followers", unread: 0 }, my_admin_access: { openReports: 2 },
  block_management_available: true, my_blocked_profiles: [{ blocked_id: person(3), blocked_at: "2026-12-03", handle: "blocked-reader", public_name: "Blocked Reader" }],
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const expires = Math.floor(Date.now() / 1000) + 3600;
const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
const session = verified => ({
  access_token: [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: userId, exp: expires, aud: "authenticated", verified }), "fixture"].join("."),
  refresh_token: "fixture", expires_in: 3600, expires_at: expires, token_type: "bearer",
  user: { id: userId, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" },
});
const fixture = createServer(async (req, res) => {
  const request = new URL(req.url, "http://localhost"), path = request.pathname;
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
      if (req.method === "PATCH" && typeof body.full_name === "string") {
        assert.equal(request.searchParams.get("id"), "eq."+userId);
        if(request.searchParams.get("updated_at")!=="eq."+revision || request.searchParams.get("full_name")!=="eq."+fullName)return send([]);
        assert.equal(body.public_name, undefined);
        nameUpdates++;
        await wait(700);
        fullName = body.full_name;
        revision = new Date(Date.parse(revision)+1000).toISOString();
        return send([{full_name:fullName,updated_at:revision}]);
      }
      return send([{ id: userId, full_name: fullName, updated_at:revision, details_prompted_at: "2026-01-01", reader_prefs: null }]);
    }
    if (path === "/rest/v1/public_profile_drafts") return send(null);
    if (path === "/rest/v1/rpc/my_username_status") return send({handle:"private-reader",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"});
    if (path === "/rest/v1/legal_documents") return send(fixturePublication);
    if (path === "/rest/v1/legal_acceptances") {
      return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    }
    if(relationshipRetries){
      if(path.endsWith("/rpc/unfollow_my_profile_user")){assert.equal(body.p_user,person(1));return send(true);}
      if(path.endsWith("/rpc/unblock_my_profile_user")){assert.equal(body.p_user,person(3));return send(true);}
      if(path.endsWith("/rpc/set_profile_follow")){assert.deepEqual(body,{p_handle:"miriam-reads",p_following:true});retryCalls.follow++;return send({message:"Synthetic failure"},500);}
      if(path.endsWith("/rpc/set_profile_block")){assert.deepEqual(body,{p_handle:"blocked-reader",p_blocked:true});retryCalls.block++;return send({message:"Synthetic failure"},500);}
    }
    if (full && fullReplies[path.split("/rpc/")[1]] !== undefined) return send(fullReplies[path.split("/rpc/")[1]]);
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
  if(relationshipRetries) for(const width of [390,1280]){
    retryCalls={follow:0,block:0};
    const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768});
    await page.context().addCookies([{url:base,name:"sb-127-auth-token",value:`base64-${encode(session(false))}`}]);
    for(const [section,remove,handle,key,message] of [["account","Unfollow @miriam-reads","miriam-reads","follow","Could not follow this account again."],["security","Unblock @blocked-reader","blocked-reader","block","This account is still unblocked."]]){
      await page.goto(base+"/settings?section="+section);
      await page.getByRole("button",{name:remove,exact:true}).click();
      await page.getByRole("button",{name:"Undo",exact:true}).click();
      await page.getByText(message,{exact:true}).waitFor();
      assert.equal(retryCalls[key],1);
      const open=page.getByRole("button",{name:"Open profile",exact:true});
      await open.click();await page.waitForURL(u=>u.pathname==="/people/"+handle);
      assert.equal(retryCalls[key],1,"persistent action never repeats a relationship mutation");
    }
    await page.close();console.log(width,"persistent failed follow/block Undo opens profile, no second mutation PASS");
  }
  if (full && !relationshipRetries) for (const [width, dark, rtl] of [[320, false, false], [390, true, false], [390, false, true], [768, false, false], [1280, true, false], [1280, false, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768, colorScheme: dark ? "dark" : "light" });
    await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode(session(false))}` }]);
    if (rtl) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.dir = "rtl"; }));
    const name = `${width}${dark ? "-dark" : ""}${rtl ? "-rtl" : ""}`, shots = process.env.DRASHX_NAV_SHOTS;
    const check = async what => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${what} fits at ${name}`);
      await page.evaluate(axeSource);
      const found = await page.evaluate(() => window.axe.run(document.querySelector("main"), { runOnly: ["wcag2a", "wcag2aa"] }));
      assert.deepEqual(found.violations.map(item => item.id + " " + item.nodes[0].html), [], `${what} at ${name}`);
      if (shots) await page.screenshot({ path: `${shots}/${what}-${name}.png`, fullPage: true });
    };
    await page.goto(base + "/settings?section=account&saved=1#account");
    const tabs = page.getByRole("tablist", { name: "Settings sections" }), panel = title => page.getByRole("tabpanel", { name: title, exact: true });
    const logOut = page.getByRole("main").getByRole("button", { name: "Log out", exact: true });
    await panel("Account").getByText("3 followers · 2 following").waitFor();
    await panel("Account").getByText("2 confirmed · 1 month earned").waitFor();
    await panel("Account").getByRole("link", { name: /^Admin\s*2 open reports$/ }).waitFor();
    assert.equal(await panel("Account").getByText("0123456789abcdef0123456789abcdef").count(), 0);
    assert.equal(await panel("Account").getByRole("textbox").count(), 0);
    await panel("Account").getByRole("button", { name: "Copy referral link", exact: true }).waitFor();
    assert.equal(await panel("Account").getByRole("button", { name: /^Unfollow / }).count(), 2);
    await page.waitForTimeout(800);
    await check("account");
    const signOutAt = width >= 1024 ? (await logOut.boundingBox()).y : null;
    for (const [title, id, row] of [["Security", "security", "Blocked accounts"], ["Help", "help", "Keyboard shortcuts"], ["Legal", "legal", "Request account deletion"]]) {
      // By keyboard once, by pointer otherwise.
      if (id === "security") { await tabs.getByRole("tab", { name: "Account" }).focus(); await page.keyboard.press(width >= 1024 ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight"); }
      else await tabs.getByRole("tab", { name: title }).click();
      await panel(title).getByText(row, { exact: true }).waitFor();
      const address = new URL(page.url());
      assert.equal(address.search + address.hash, `?section=${id}`);
      if (signOutAt !== null) assert.ok(Math.abs((await logOut.boundingBox()).y - signOutAt) < 1, `Log out stays in place on ${title}`);
      await check(id);
      await page.reload();
      await panel(title).getByText(row, { exact: true }).waitFor();
      assert.equal(await tabs.getByRole("tab", { name: title }).getAttribute("aria-selected"), "true");
      await page.waitForTimeout(600);
    }
    await panel("Legal").getByRole("link", { name: "Request account deletion", exact: true }).click();
    await page.getByRole("heading", { name: "Request account and data deletion", level: 1 }).waitFor();
    await page.goBack();
    await panel("Legal").getByText("Request account deletion", { exact: true }).waitFor();
    if (!rtl) for (const path of ["/help/user-guide", "/help/keyboard-shortcuts", "/help/data-deletion", "/legal/terms"]) {
      await page.goto(base + path); await page.waitForTimeout(500); await check(path.slice(1).replace("/", "-"));
    }
    await page.close();
    console.log(`Settings sections, addresses, reload, steady Log out and subpages passed at ${name}.`);
  }
  if (!full) for (const width of [320, 390, 1280]) {
    reset();
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768 });
    await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode(session(false))}` }]);
    await page.goto(base + "/settings");
    const account = page.locator("#account");
    const fields = account.getByLabel("Full name", { exact: true });
    const pencil = account.getByRole("button",{name:"Edit full name",exact:true});
    const security=page.locator("#security");
    const password = security.getByRole("button", { name: "Change password", exact: true });
    await pencil.waitFor();
    assert.equal(await fields.count(), 0);
    assert.ok(await account.getByText("Private Reader",{exact:true}).isVisible());
    assert.ok(await account.getByText(email, { exact: true }).isVisible());
    assert.equal(await password.isVisible(),false);
    const tabs=page.getByRole("tablist",{name:"Settings sections"});
    assert.equal(await tabs.getByRole("tab").count(),4);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert(await tabs.getByRole("tab").evaluateAll(items=>items.every(item=>item.getBoundingClientRect().height>=44)));
    if(process.env.DRASHX_NAV_SHOTS)await page.screenshot({path:process.env.DRASHX_NAV_SHOTS+"/settings-313-"+width+".png",fullPage:true});
    await page.waitForFunction(width=>document.querySelector('[role=tablist][aria-label="Settings sections"]')?.getAttribute("aria-orientation")===(width>=1024?"vertical":"horizontal"),width);
    if(width>=1024){const l=await tabs.boundingBox(),r=await page.getByRole("tabpanel",{name:"Account",exact:true}).boundingBox();assert(l&&r&&l.x+l.width<r.x);}
    await tabs.getByRole("tab",{name:"Security"}).click();assert.ok(await password.isVisible());assert.equal(await fields.isVisible(),false);
    await tabs.getByRole("tab",{name:"Account"}).click();
    await pencil.click();await fields.fill("Unsaved local name");
    await tabs.getByRole("tab",{name:"Help"}).click();
    assert.equal(await fields.isVisible(),false);
    await tabs.getByRole("tab",{name:"Account"}).click();
    await pencil.waitFor();assert.ok(await account.getByText("Unsaved local name",{exact:true}).isVisible());
    await account.getByRole("button",{name:"Undo full name change",exact:true}).click();await account.getByText("Private Reader",{exact:true}).waitFor();assert.equal(fullName,"Private Reader");assert.equal(nameUpdates,2);
    assert.equal(await page.getByRole("main").getByRole("button",{name:"Log out",exact:true}).count(),1);
    const workspace=page.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});
    if(width<1280) await workspace.getByRole("button",{name:"Profile",exact:true}).click();
    if(width<1280) await page.getByRole("navigation",{name:"Profile navigation"}).getByRole("link",{name:"View profile",exact:true}).click();
    else await workspace.getByRole("link",{name:"Profile",exact:true}).click();
    await page.getByText(/Only you can see/).filter({visible:true}).first().waitFor();
    await page.getByRole("link",{name:"Edit profile",exact:true}).click();
    await page.getByRole("heading", { name: "Profile", exact: true }).waitFor();
    const privacyPanel=page.locator('details[name="profile-panel"]').filter({visible:true,has:page.locator("summary").filter({hasText:/Privacy/})});
    try{await privacyPanel.waitFor({timeout:6000});}catch(e){console.log("Profile fixture diagnostic",await page.locator("main").filter({visible:true}).innerText());throw e;}
    if(await privacyPanel.getAttribute("open")===null)await privacyPanel.locator("summary").click();
    assert.equal(await page.locator('input[name="public_name"]').inputValue(), "");
    assert.equal(await page.getByText(email, { exact: true }).isVisible(), false);
    assert.equal(await page.getByLabel("Full name", { exact: true }).isVisible(), false);

    await page.goto(base + "/account?error=name&unsafe=discarded");
    await page.waitForURL(url => url.pathname === "/settings" && url.searchParams.get("section") === "account");
    assert.equal(new URL(page.url()).searchParams.has("unsafe"), false);
    await account.getByText(/Enter your full name\.$/).waitFor();

    await page.goto(base+"/settings");
    await pencil.click();await fields.fill("   ");
    await account.getByRole("button", { name: "Done editing full name" }).click();
    await account.getByRole("alert").getByText(/Enter your full name\.$/).waitFor();
    assert.equal(fullName, "Private Reader");
    await fields.fill("Updated Private Reader");
    const done=account.getByRole("button",{name:"Done editing full name"});
    await done.click();await account.getByRole("status").getByText("Saving…").waitFor();
    assert.ok(await done.isDisabled());await done.evaluate(button=>button.click());
    await account.getByRole("status").getByText("Full name saved.").waitFor();
    assert.equal(nameUpdates, 3);
    assert.equal(fullName, "Updated Private Reader");
    await pencil.waitFor();await account.getByText(fullName,{exact:true}).waitFor();

    await tabs.getByRole("tab",{name:"Security"}).click();
    const submitPassword = async (current, next, again) => {
      await security.getByLabel("Current password", { exact: true }).fill(current);
      await security.getByLabel("New password", { exact: true }).fill(next);
      await security.getByLabel("Confirm new password", { exact: true }).fill(again);
      await password.evaluate(button => button.scrollIntoView({ block: "center" }));
      await password.click();
    };
    await submitPassword(oldPassword, newPassword, "Fixture-mismatch-491!");
    await security.getByText(/The new passwords don’t match\.$/).waitFor();
    const mismatch = page.locator("main:visible [role=alert]").getByText("The new passwords don’t match.");
    await mismatch.waitFor(); assert.equal(await page.locator("[data-action-toast]").count(), 0, "one message only");
    for(const label of ["New password","Confirm new password"]){const field=security.getByLabel(label,{exact:true});assert.equal(await field.getAttribute("aria-invalid"),"true");assert.equal(await field.getAttribute("aria-describedby"),"account-password-error");}
    assert.equal(await security.getByLabel("Current password",{exact:true}).getAttribute("aria-invalid"),null);
    assert.deepEqual(credentialChecks, []);
    await submitPassword("not-the-password", newPassword, newPassword);
    await security.getByText(/Your current password could not be verified/).waitFor();
    assert.equal(await security.getByLabel("Current password",{exact:true}).getAttribute("aria-invalid"),"true");
    assert.equal(await security.getByLabel("New password",{exact:true}).getAttribute("aria-invalid"),null);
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
    await tabs.getByRole("tab",{name:"Account"}).click();await pencil.waitFor();assert.equal(await fields.count(),0);
    await page.close();
    console.log(`Private Account segments, profile menu, validation, and password verification passed at ${width}px.`);
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
