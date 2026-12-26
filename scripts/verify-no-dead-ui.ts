import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Every interface file must be reachable from a route, and shared fonts must not load on every page. */
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "app", "lib", "data", "scripts", "proxy.ts"], { encoding: "utf8" })
  .split("\n").filter(file => /\.tsx?$/.test(file));
const known = new Set(files);
const read = (file: string) => { try { return readFileSync(file, "utf8"); } catch { return ""; } };
function target(from: string, specifier: string): string | undefined {
  const base = specifier.startsWith("@/") ? specifier.slice(2) : specifier.startsWith(".") ? path.posix.join(path.posix.dirname(from), specifier) : null;
  return base === null ? undefined : [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(file => known.has(file));
}
const queue = files.filter(file => file === "proxy.ts" || /^app\/(?:.*\/)?(?:page|layout|route|loading|error|global-error|not-found|template|default|sitemap|robots|manifest|opengraph-image|twitter-image|icon|apple-icon)\.tsx?$/.test(file));
assert(queue.length > 50, "the route list is incomplete");
const reached = new Set(queue);
for (let file = queue.pop(); file; file = queue.pop()) {
  for (const match of read(file).matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g)) {
    const next = target(file, match[1]);
    if (next && !reached.has(next)) { reached.add(next); queue.push(next); }
  }
}
assert.deepEqual(files.filter(file => file.startsWith("app/") && read(file) && !reached.has(file)), [], "remove interface files that no route uses");

const layout = read("app/layout.tsx"), scripture = read("lib/fonts.ts");
assert.equal((scripture.match(/preload: false/g) ?? []).length, 2, "scripture fonts must not be preloaded on every page");
assert.match(layout, /Geist_Mono\(\{[^}]*preload: false/, "the monospace font must not be preloaded on every page");
assert(!/reader-fonts/.test(layout), "early scripture fonts belong to the reader routes");
for (const page of ["app/read/[book]/[chapter]/page.tsx", "app/projects/[slug]/commentary/[book]/[chapter]/page.tsx"]) assert.match(read(page), /readerFontClass/, `${page} must request its scripture fonts early`);
console.log(`Every interface file is used by a route (${reached.size} files reached), and only the reader requests scripture fonts early.`);
