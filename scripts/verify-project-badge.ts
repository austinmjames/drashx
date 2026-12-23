import assert from "node:assert/strict";
import fs from "node:fs";
import { automaticProjectBadge,badgeDraftDefault,badgeFills,badgeInks,badgeShapes,badgeSymbols,parseBadgeGlyph,parseProjectBadge } from "../lib/project-badge";
assert.equal(badgeShapes.length,13);assert.equal(badgeFills.length,26);assert.equal(badgeSymbols.length,17);assert.equal(badgeInks.length,25);
assert.deepEqual(parseProjectBadge(badgeDraftDefault),badgeDraftDefault);
assert.equal(automaticProjectBadge("Numash").letter,"N");
assert.equal(automaticProjectBadge("שָׁלוֹם").letter,"שָׁ");
assert.equal(automaticProjectBadge("…").symbol,"none");
for(const glyph of ["שָׁ","α","7","★","🔥","👩‍🔬","🇮🇱","é","&"]) assert.equal(parseBadgeGlyph(glyph),glyph.normalize("NFC"));
for(const invalid of ["AB","a b","<",">","\u202eA","\u0001","👩👨","\u0301"]) assert.equal(parseBadgeGlyph(invalid),null);
assert.equal(parseProjectBadge({...badgeDraftDefault,symbol:"letter",letter:" ש "})?.letter,"ש");
assert.equal(parseProjectBadge({...badgeDraftDefault,symbol:"letter",letter:"AB"}),null);
assert.equal(parseProjectBadge({...badgeDraftDefault,fill:"red"})?.fill,"red");
assert.equal(parseProjectBadge({...badgeDraftDefault,fill:"#ffffff"}),null);
assert.equal(parseProjectBadge({...badgeDraftDefault,symbol:"flame",letter:"A"})?.letter,null);
const css=fs.readFileSync("app/globals.css","utf8");
function luminance(hex:string){return [0,2,4].reduce((sum,offset,index)=>{const srgb=Number.parseInt(hex.slice(offset,offset+2),16)/255;return sum+(srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4)*[.2126,.7152,.0722][index];},0);}
function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
for(const [kind,values] of [["fill",badgeFills],["ink",badgeInks]] as const){
 for(const name of values){if(name==="none")continue;
 const pair=css.match(new RegExp(`data-badge-${kind}="${name}"\\] \\{ --badge-${kind}: #(\\w{6}); --badge-${kind}-edge: #(\\w{6});`));
 assert(pair,`Missing badge ${kind} ${name}`);
 assert(contrast(pair[1],pair[2])>=4.5,`Low contrast edge: ${kind} ${name}`);
 }
}
assert.match(css,/data-badge-fill="none"\] \{ --badge-fill: transparent/);
assert.match(css,/forced-colors: active.*dx-project-badge/);
console.log("Expanded project badge palettes, contrast edges, Unicode grapheme and automatic initial PASS");
