// Every public asset or worker logic change produces a fresh cache namespace.
// Run with --write after an intentional shell change; CI rejects stale versions.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const path="public/offline-sw.js";
const source=readFileSync(path,"utf8");
const version=/const shellCache=shellPrefix\+"v([a-f0-9]{16})";/;
const match=source.match(version);assert.ok(match,"Missing shell version");
const assets=[...source.matchAll(/\["(\/(?:offline|brand)\/[^"]+|\/manifest\.webmanifest)","[^"]+"\]/g)].map(x=>x[1]);
assets.push("/offline/index.html");
assert.equal(new Set(assets).size,assets.length);
const hash=createHash("sha256").update(source.replace(version,'const shellCache=shellPrefix+"vVERSION";'));
for(const asset of assets.sort()){
 const file=asset==="/manifest.webmanifest"?"app/manifest.ts":"public"+asset;
 hash.update(file+"\0").update(readFileSync(file)).update("\0");
}
const expected=hash.digest("hex").slice(0,16);
if(process.argv.includes("--write"))writeFileSync(path,source.replace(version,`const shellCache=shellPrefix+"v${expected}";`));
else assert.equal(match[1],expected,"Offline shell asset changed; run node scripts/verify-offline-shell-version.mjs --write");
console.log("Offline shell cache revision: "+expected);
