import assert from "node:assert/strict";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
const headers = { "user-agent": "Googlebot" };
async function inspect(path) {
  return fetch(base + path, { headers, redirect: "manual" });
}
const token = "not-an-actual-token";
for (const path of ["/login", "/register", "/projects", "/projects/new", "/projects/sample",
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
for (const path of ["/login", "/register"]) {
  assert.ok(robots.includes(`Allow: ${path}$`));
  assert.ok(robots.includes(`Disallow: ${path}`));
}
for (const path of ["/auth", "/invite", "/projects", "/p", "/legal/accept"]) {
  assert.ok(robots.includes(`Disallow: ${path}`));
  assert.ok(!robots.includes(`Allow: ${path}`));
}
for (const path of ["/", "/legal/privacy", "/read/genesis/1", "/people/sample"]) {
  const response = await inspect(path);
  assert.equal(response.headers.get("x-robots-tag"), null, path);
}
console.log("Verified noindex headers and page metadata, limited form crawling, and unchanged public routes.");
