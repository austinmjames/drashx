// Measure the actual SVG silhouette parts for the small head-only portrait.
// Run after changing avatar artwork: node scripts/build-avatar-head-bounds.mjs
// The app uses only these compact bounds, not Chromium, to fit the saved head.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";
const art = JSON.parse(readFileSync(new URL("../data/avatar-parts.json",import.meta.url),"utf8"));
const target = new URL("../data/avatar-head-bounds.json",import.meta.url);
const entries = Object.entries(art.parts).filter(([id]) => /^(?:head--|ears--|hair--|hat--|facialhair--|peyot--|audio--|earrings--)/u.test(id) || /^prop--unisex--(?:rose-tuck|monocle|glow|party-horn|cigar)$/u.test(id));
const partsHash = createHash("sha256").update(JSON.stringify(entries)).digest("hex");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/u.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
try {
  const page = await browser.newPage();
  await page.setContent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs>${art.defs}</defs><g id="measure"/></svg>`);
  const bounds = await page.evaluate(entries=>{
    const g=document.querySelector("#measure"), result={};
    for(const [id,markup] of entries){g.innerHTML=markup;const b=g.getBBox();
      // Round outward, allowing tiny floating-point error at exact integers.
      result[id]=[Math.floor(b.x+.001),Math.floor(b.y+.001),Math.ceil(b.x+b.width-.001),Math.ceil(b.y+b.height-.001)];
    }return result;
  },entries);
  const out=`${JSON.stringify({partsHash,bounds})}\n`;
  if(process.argv.includes("--check")){if(readFileSync(target,"utf8")!==out)throw Error("Avatar head bounds are out of date. Run scripts/build-avatar-head-bounds.mjs");}
  else writeFileSync(target,out);
  console.log(`${entries.length} avatar head-part bounds measured.`);
} finally {await browser.close();}
