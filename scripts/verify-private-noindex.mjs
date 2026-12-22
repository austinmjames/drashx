import assert from "node:assert/strict";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
const headers = { "user-agent": "Googlebot" };
async function inspect(path) {
  return fetch(base + path, { headers, redirect: "manual" });
}
const token = "not-an-actual-token";
for (const path of ["/login", "/register", "/account", "/account/details", "/settings", "/profile", "/profile/view", "/review", "/review?mode=mentions", "/admin", "/admin/support", "/admin/catalog", "/projects", "/projects/new", "/projects/sample",
  "/projects/sample/commentary/genesis/1", "/invite/" + token, "/auth/confirm", "/p/sample", "/legal/accept",
  "/login?next=%2Finvite%2F" + token]) {
  const response = await inspect(path);
  assert.match(response.headers.get("x-robots-tag") ?? "", /noindex,\s*nofollow/, path);
}
for (const path of ["/login", "/register", "/projects", "/projects/new", "/invite/" + token, "/legal/accept"]) {
  const response = await inspect(path);
  assert.ok(/<meta[^>]+name="robots"[^>]+content="noindex, nofollow"/.test(await response.text()), path);
}
const robots = await (await inspect("/robots.txt")).text();
const lines = robots.split(/\r?\n/);
const disallow = lines.filter(line=>line.startsWith("Disallow: ")).map(line=>line.slice(10));
// Google robots patterns use prefix matching unless a trailing $ ends the URL.
const blocked = url => disallow.some(rule=>rule.endsWith("$") ? url===rule.slice(0,-1) : url.startsWith(rule));
for (const path of ["/login", "/register"]) {
  assert.ok(lines.includes(`Allow: ${path}$`));
  assert.ok(!blocked(path) && blocked(path+"/child") && blocked(path+"?next=%2Fprojects"));
}
for (const path of ["/account", "/admin", "/api", "/auth", "/invite", "/profile", "/projects", "/p", "/review", "/settings", "/legal/accept"]) {
  assert.ok(blocked(path) && blocked(path+"/child") && blocked(path+"?query=1"),path);
  assert.ok(!lines.includes(`Allow: ${path}$`));
}
for (const path of ["/pricing", "/people/sample", "/apple-icon.png", "/read/genesis/1", "/legal/privacy", "/profile-public", "/projects-public"]) {
  assert.ok(!blocked(path),path+" should not match a private route prefix");
}
for (const path of ["/", "/legal/privacy", "/read/genesis/1", "/browse", "/people/sample", "/pricing", "/help/user-guide", "/changelog", "/feed.xml"]) {
  const response = await inspect(path);
  assert.equal(response.headers.get("x-robots-tag"), null, path);
}
console.log("Verified noindex headers and page metadata, limited form crawling, and unchanged public routes.");
