// Run after npm run build. Uses an isolated Supabase HTTP stand-in and Next's
// production server, so no database, user account, or credentials are needed.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const prefs = {
  theme: "dark", layout: "stacked", show: "both", fontStep: 2,
  originalFontStep: null, vowels: true, cantillation: false,
};
const coverage={showCommentary:true,showTranslation:true,commentaryColor:"default",translationColor:"default"};
let interrupt = null;
const rows = new Map([[other, { id: other, reader_prefs: { ...prefs, theme: "light" }, full_name: "Other" }]]);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const expiresAt = Math.floor(Date.now() / 1000) + 3600;
const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: owner, exp: expiresAt })}.mock`;
const cookie = `sb-127-auth-token=base64-${encode({
  access_token: accessToken, refresh_token: "fixture", expires_at: expiresAt,
  expires_in: 3600, token_type: "bearer", user: { id: owner },
})}`;

const mock = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    assert.equal(req.headers.authorization, `Bearer ${accessToken}`);
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/user") {
      res.end(JSON.stringify({ id: owner, email: "fixture@example.test", aud: "authenticated", role: "authenticated" }));
      return;
    }
    assert.equal(url.pathname, "/rest/v1/profiles");
    if (req.method === "GET") {
      assert.equal(url.searchParams.get("id"), `eq.${owner}`);
      res.end(JSON.stringify(rows.has(owner) ? [{ reader_prefs: rows.get(owner).reader_prefs }] : []));
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const row = JSON.parse(body);
    if (req.method === "POST") {
      assert.deepEqual(Object.keys(row).sort(), ["id", "reader_prefs"]);
      assert.equal(row.id, owner);
      if (rows.has(owner)) return void res.writeHead(409).end(JSON.stringify({ code: "23505", message: "duplicate" }));
      rows.set(owner, row);
      return void res.writeHead(201).end();
    }
    assert.equal(req.method, "PATCH");
    assert.deepEqual(Object.keys(row), ["reader_prefs"]);
    assert.equal(url.searchParams.get("id"), `eq.${owner}`);
    // Another device saves between this request's read and its write.
    if (interrupt) { const change = interrupt; interrupt = null; change(); }
    const before = rows.get(owner).reader_prefs ?? null, wanted = url.searchParams.get("reader_prefs");
    if (before === null ? wanted !== "is.null" : wanted !== `eq.${JSON.stringify(before)}`) return void res.end("[]");
    rows.set(owner, { ...rows.get(owner), ...row });
    res.end(JSON.stringify([{ id: owner }]));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end(JSON.stringify({ message: "Unexpected fixture request" }));
  }
});
// The address is fixed when the site is built, so a build for a fixture needs the same port here.
mock.listen(Number(process.env.DRASHX_FIXTURE_API_PORT ?? 0), "127.0.0.1");
await once(mock, "listening");

const port = process.env.DRASHX_TEST_PORT ?? "31446";
const base = `http://127.0.0.1:${port}`;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mock.address().port}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
  },
  stdio: ["ignore", "inherit", "inherit"],
});

try {
  const route = `${base}/api/account/settings`;
  async function request(method, { signedIn = true, body, type = "application/json", origin, device } = {}) {
    return fetch(device ? `${route}?device=${device}` : route, {
      method,
      headers: {
        ...(signedIn ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { "Content-Type": type } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
  }
  let guest;
  for (let i = 0; i < 80 && !guest; i++) {
    try { guest = await request("GET", { signedIn: false }); }
    catch { await new Promise((resolve) => setTimeout(resolve, 125)); }
  }
  assert.equal(guest?.status, 401);
  assert.equal((await request("PUT", { signedIn: false, body: prefs })).status, 401);
  assert.deepEqual(await (await request("GET")).json(), { readerPrefs: null });
  assert.equal((await request("PUT", { body: "{" })).status, 400);
  assert.equal((await request("PUT", { body: { ...prefs, fontStep: 999 } })).status, 400);
  assert.equal((await request("PUT", { body: { ...prefs, id: other } })).status, 400);
  assert.equal((await request("PUT", { body: prefs, type: "text/plain" })).status, 415);
  assert.equal((await request("PUT", { body: prefs, origin: "https://elsewhere.example" })).status, 403);

  assert.equal((await request("PUT", { body: prefs, origin: base })).status, 200);
  rows.get(owner).full_name = "Keep this name";
  assert.equal((await request("PUT", { body: { ...prefs, fontStep: 3 } })).status, 200);
  const loaded = await request("GET");
  assert.equal(loaded.status, 200);
  assert.match(loaded.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await loaded.json(), { readerPrefs: { ...prefs, fontStep: 3,coverage } });
  const custom={...coverage,showCommentary:false,translationColor:"gold"};
  assert.equal((await request("PUT",{body:{...prefs,coverage:custom}})).status,200);
  assert.equal((await request("PUT",{body:{...prefs,coverage:{...custom,commentaryColor:"gold"}}})).status,400);
  assert.equal((await request("PUT",{body:{...prefs,coverage:{...custom,translationColor:"url(bad)"}}})).status,400);
  // Cached older clients must not erase newer coverage selections.
  assert.equal((await request("PUT",{body:{...prefs,fontStep:4}})).status,200);
  assert.deepEqual(await (await request("GET")).json(),{readerPrefs:{...prefs,fontStep:4,coverage:custom}});
  assert.equal((await request("PUT",{body:{...prefs,theme:"sepia",coverage:custom}})).status,200);
  assert.deepEqual(await (await request("GET")).json(),{readerPrefs:{...prefs,theme:"sepia",coverage:custom}});
  assert.equal((await request("PUT",{body:{...prefs,theme:"invalid",coverage:custom}})).status,400);
  // A phone and a computer keep their own settings (#47).
  const load = async device => (await (await request("GET", { device })).json()).readerPrefs;
  const save = async (device, body) => assert.equal((await request("PUT", { device, body })).status, 200);
  const computer = { ...prefs, theme: "sepia", coverage: custom };
  // Saved before devices were split: both start from the same settings.
  rows.get(owner).reader_prefs = computer;
  assert.deepEqual([await load("phone"), await load("computer"), await load()], [computer, computer, computer]);
  const phone = { ...computer, theme: "dark", fontStep: 0 };
  await save("phone", phone);
  assert.deepEqual([await load("phone"), await load("computer")], [phone, computer]);
  const larger = { ...computer, fontStep: 3 };
  await save("computer", larger);
  assert.deepEqual([await load("phone"), await load("computer")], [phone, larger]);
  // The version before this one reads the computer's settings and ignores the rest.
  const { phone: kept, ...flat } = rows.get(owner).reader_prefs;
  assert.deepEqual([flat, kept], [larger, phone]);
  // Changing the computer first does not carry over to the phone.
  rows.get(owner).reader_prefs = computer; await save("computer", larger);
  assert.deepEqual([await load("phone"), await load("computer")], [computer, larger]);
  // Both save at the same moment: neither is lost.
  interrupt = () => { rows.get(owner).reader_prefs = { ...rows.get(owner).reader_prefs, phone }; };
  await save("computer", computer);
  assert.deepEqual([await load("phone"), await load("computer")], [phone, computer]);
  assert.equal(rows.get(owner).full_name, "Keep this name");
  // A profile with no settings yet, and no profile at all.
  rows.get(owner).reader_prefs = null; await save("phone", phone); assert.deepEqual(await load("phone"), phone);
  rows.delete(owner); await save("computer", computer); assert.deepEqual(await load("computer"), computer);
  assert.equal((await request("GET", { device: "watch" })).status, 400);
  assert.equal((await request("PUT", { device: "watch", body: prefs })).status, 400);
  assert.equal(rows.get(other).reader_prefs.theme, "light");
  console.log("Account settings HTTP checks passed.");
} finally {
  next.kill();
  mock.closeAllConnections();
  mock.close();
}
