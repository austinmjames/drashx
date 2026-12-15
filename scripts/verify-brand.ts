import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import manifest from "../app/manifest";

const read = (name: string) => readFileSync(name, "utf8");
const logo = read("app/components/dx-monogram.tsx").match(/DX_PATH = "([^"]+)"/)?.[1];
assert.ok(logo, "the DX silhouette is defined");
for (const asset of ["app/icon.svg", "public/brand/dx-dark.svg", "public/brand/dx-light.svg"]) {
  assert.ok(read(asset).includes(`d="${logo}"`), `${asset} must use the header silhouette`);
}
assert.ok(readFileSync("app/favicon.ico").length > 0);
const icons = manifest().icons ?? [];
assert.deepEqual(icons.map((i) => i.sizes), ["192x192", "512x512"]);
for (const { src, sizes, type, purpose } of icons) {
  assert.equal(type, "image/png");
  assert.equal(purpose, "any");
  assert.match(src, /^\/brand\/dx-app-\d+\.png$/);
  const png = readFileSync(`public${src}`);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.toString("ascii", 12, 16), "IHDR");
  assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes);
}
console.log("Verified the shared DX silhouette and manifest icon files.");
