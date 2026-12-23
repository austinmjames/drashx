import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {CustomAvatarArt} from "../app/components/custom-avatar-art";
import {defaultCustomAvatar,defaultExpandedAvatar,customAvatarOptions,legacyAvatarOptions,type CustomAvatarRecipe} from "../lib/custom-avatar";
const svg=(r:CustomAvatarRecipe)=>renderToStaticMarkup(<CustomAvatarArt recipe={r} className="size-8"/>).split("<svg")[1];
assert.equal(svg(defaultCustomAvatar),svg(defaultExpandedAvatar),"v2 automatic styling preserves v1 geometry");
for(const key of ["shirt","headwear","hair","facialHair","accessory","eyes","necklace"] as const){
 const values=customAvatarOptions[key].filter(value=>!(legacyAvatarOptions[key] as readonly string[]).includes(value));
 const distinct=new Set(values.map(value=>svg({...defaultExpandedAvatar,[key]:value})));assert.equal(distinct.size,values.length,key+" new choices must have distinct actual SVG art");assert(!distinct.has(svg(defaultExpandedAvatar)),key+" new choices cannot be placeholders");
}
for(const key of ["faceShape","expression","peyot","freckles","mole","eyebrowThickness","eyebrowShape"] as const){const art=new Set(customAvatarOptions[key].map(value=>svg({...defaultExpandedAvatar,[key]:value})));assert.equal(art.size,customAvatarOptions[key].length,key+" must be distinct geometry");}
assert.notEqual(svg({...defaultExpandedAvatar,presentation:"feminine"}),svg({...defaultExpandedAvatar,presentation:"neutral"}));
const styled={...defaultExpandedAvatar,peyot:"long" as const,facialHair:"connected-beard" as const,lipstick:"lipstick" as const,headwear:"fedora" as const};
assert.match(svg(styled),/data-portrait-peyot="long"/);assert.match(svg(styled),/portrait-lipstick/);
assert.equal(svg({...styled,presentation:"feminine"}),svg({...styled,presentation:"feminine",facialHair:"none",peyot:"none"}));
assert.equal(svg({...styled,presentation:"masculine"}),svg({...styled,presentation:"masculine",lipstick:"none"}));
assert.equal(svg({...defaultExpandedAvatar,headwear:"fedora",hair:"afro"}),svg({...defaultExpandedAvatar,headwear:"fedora",hair:"bald"}),"fedora must occlude hair above brim");

const css=readFileSync("app/globals.css","utf8"),lum=(hex:string)=>{const expanded=hex.length===3?[...hex].map(c=>c+c).join(""):hex;const rgb=[0,2,4].map(i=>parseInt(expanded.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
for(const bg of customAvatarOptions.background){const rule=css.match(new RegExp(`\\[data-avatar-background="${bg}"\\][^}]*--avatar-fill: ([^;]+);`));assert(rule,bg+" background token");for(const hex of rule[1].match(/#[0-9a-f]{3,6}/gi)??[]){assert((lum(hex.slice(1))+.05)/(lum("483c37")+.05)>=4.5,bg+" contrast");}}
console.log("Small avatar deterministic SVG artwork PASS: v1 parity, every new wardrobe/hat/face/expression/hair/accessory distinct, Female features.");
