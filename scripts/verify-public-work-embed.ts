// #202: what another site can frame, and what never reaches it.
import assert from "node:assert/strict";
import type { PublishedWork } from "../lib/public-work-publication";
import { isWorkEmbedPath, workEmbedCode, workEmbedHtml, workEmbedPolicy } from "../lib/public-work-embed";

const id = "20200000-0000-4000-8000-000000000001", origin = "https://www.drashx.com";
assert(isWorkEmbedPath(`/published-works/${id}/embed`));
for (const path of ["/published-works/embed", `/published-works/${id}`, `/published-works/${id}/embed/`, `/published-works/${id}/embed/x`, `/shared-works/${id}/embed`, "/published-works/x/embed", "/projects/a/embed"]) assert(!isWorkEmbedPath(path), path);

const code = workEmbedCode(`${origin}/published-works/${id}`, `"><script>alert(1)</script>`)!;
assert.match(code, new RegExp(`^<iframe src="${origin}/published-works/${id}/embed" title="[^"<>]+" `));
assert.match(code, /sandbox="allow-popups allow-popups-to-escape-sandbox"/); assert.doesNotMatch(code, /allow-scripts|allow-same-origin|<script/);
for (const url of ["", "javascript:alert(1)", `${origin}/shared-works/${id}`, `${origin}/published-works/${id}?a=1`, `https://u:p@www.drashx.com/published-works/${id}`, `${origin}/published-works/nope`]) assert.equal(workEmbedCode(url, "x"), null, url);

const work: PublishedWork = { id, projectId: id, kind: "commentary", title: `<img src=x onerror=alert(1)> & "title"`, reference: "Genesis 1:1", byline: "A </p><script>", publishedAt: "2026-12-01T00:00:00Z", book: "genesis", chapter: 1,
  body: "First **bold** line{{fn:1}}.\n\nבְּרֵאשִׁית <script>alert(2)</script>", footnotes: [{ number: 1, body: "A footnote" }] };
const html = workEmbedHtml(work, origin, "Project <b>");
assert.doesNotMatch(html, /<script|<img|onerror=alert\(1\)>|javascript:|<form|<b>/); assert.doesNotMatch(html, /A footnote|\{\{fn|\*\*/);
assert.match(html, /<p dir="auto">First bold line\.<\/p><p dir="auto">בְּרֵאשִׁית &#60;script&#62;/); assert.match(html, /Project &#60;b&#62;/);
assert.equal(html.match(/https?:\/\/[^"]+/g)!.every(url => url === `${origin}/published-works/${id}`), true, "nothing is loaded from anywhere");
assert.match(workEmbedPolicy, /default-src 'none'/); assert.match(workEmbedPolicy, /frame-ancestors https:$/); assert.doesNotMatch(workEmbedPolicy, /script-src/);
console.log("Public commentary embed PASS");
