// Googlebot and Bingbot must get one canonical address, inside <head>, on every kind of public page (#823).
// Next.js streams it into <body> for other visitors, where Google ignores it. Needs a finished build; run with tsx.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots.js";
import nextConfig from "../next.config.ts";

const config = nextConfig.default ?? nextConfig;

for (const bot of HTML_LIMITED_BOT_UA_RE.source.split("|")) assert(config.htmlLimitedBots.source.split("|").includes(bot), `next.config.ts keeps Next.js's own entry ${bot}`);
const google = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const port = process.env.DRASHX_TEST_PORT ?? "4613", root = `http://127.0.0.1:${port}`, site = "https://www.drashx.com";
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: "ignore" });
// Path, its canonical address if different, and words the page must contain, so a crawler is never sent an empty shell.
const pages = [
  ["/", undefined, "DrashX"], ["/browse"], ["/browse/tanakh"], ["/browse/quran/al-isra"], ["/for/readers"], ["/features"], ["/legal/privacy"], ["/research/topics/angels", null],
  ["/read/genesis/1", undefined, "In the beginning"], ["/read/genesis/1?v=3", "/read/genesis/1", "Let there be light"], ["/read/genesis/1/1", undefined, "In the beginning"],
  ["/read/alma/11?v=36", "/read/alma/11", "Zeezrom"], ["/read/alma/32/21", undefined, "faith"], ["/read/ali-imran/3?v=90", "/read/ali-imran/3"], ["/read/yunus/10?v=77&resume=0", "/read/yunus/10"], ["/read/matthew/1", undefined, "Joseph"],
];
try {
  for (let i = 0; ; i++) { if (await fetch(root + "/browse").then(r => r.ok, () => false)) break; assert(i < 80, "server starts"); await sleep(250); }
  for (const [name, agent] of [["Googlebot", google], ["Bingbot", "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"]]) for (const [path, canonical, words] of pages) {
    const response = await fetch(root + path, { headers: { "user-agent": agent } }), html = await response.text(), head = html.slice(0, html.indexOf("</head>"));
    assert.equal(response.status, 200, `${name} ${path}`); assert(html.trimEnd().endsWith("</html>"), `${name} ${path} is complete`);
    const all = [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)], inHead = [...head.matchAll(/<link rel="canonical" href="([^"]*)"/g)];
    assert.equal(all.length, inHead.length, `${name} ${path} has no canonical outside <head>`);
    if (canonical !== null) { assert.equal(inHead.length, 1, `${name} ${path} has one canonical in <head>`); assert.equal(inHead[0][1].replace(/\/$/, ""), (site + (canonical ?? path)).replace(/\/$/, ""), `${name} ${path}`); }
    assert(/<title>[^<]+<\/title>/.test(head) && /<meta name="description"/.test(head), `${name} ${path} title and description`);
    if (words) assert(html.includes(words), `${name} ${path} contains “${words}”`);
  }
  console.log(`${pages.length} pages: one canonical address in <head> for Googlebot and Bingbot PASS`);
} finally { app.kill(); }
