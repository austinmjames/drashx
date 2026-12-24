import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {ProjectIconSvg,renderProjectIconSvgString} from "../app/components/project-icon/ProjectIconSvg";
import {DEFAULT_PROJECT_ICON_CONFIG,PROJECT_ICON_PRESETS,createRandomProjectIconConfig,parseProjectIconConfig} from "../app/components/project-icon/catalog";
import {badgeFills,badgeShapes,badgeSymbols,badgeInks,parseProjectBadge,badgeDraftDefault} from "../lib/project-badge";
import {iconConfigFromBadge,legacyBadgeForIcon} from "../lib/project-icon-compat";
import {publicProjectPreviewImage} from "../app/share/public-project-card";
(async()=>{
const base=DEFAULT_PROJECT_ICON_CONFIG;
const malicious={...base,customForeground:'" onclick="alert(1)'};
assert.equal(parseProjectIconConfig(malicious),null);
assert.equal(parseProjectIconConfig({...base,legacyMeta:{token:"secret"}}),null);
assert.equal(parseProjectIconConfig({...base,schemaVersion:2}),null);
assert.equal(parseProjectIconConfig({...base,monogramText:"a\u202e"}),null);
const validXml=renderProjectIconSvgString({...base,emblem:"monogram",monogramText:'<x&"\'>'},256,'<svg onload="x">','x" onload="alert(1)');
assert.ok(validXml.includes('&lt;x&amp;&quot;&apos;&gt;'));
assert.ok(!validXml.includes('<x&')&&!validXml.includes('onload="'));
const all=[...PROJECT_ICON_PRESETS.map(p=>({schemaVersion:1 as const,...p.config})),...Array.from({length:40},()=>createRandomProjectIconConfig())];
for(const config of all)assert.ok(parseProjectIconConfig(config));
const markup=renderToStaticMarkup(<>{all.map((config,i)=><ProjectIconSvg config={config} idPrefix="same-prefix" key={i} size={24}/>)}</>);
const ids=[...markup.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
for(const shape of badgeShapes)assert.ok(parseProjectIconConfig(iconConfigFromBadge({...badgeDraftDefault,shape})));
for(const fill of badgeFills)assert.ok(parseProjectIconConfig(iconConfigFromBadge({...badgeDraftDefault,fill})));
for(const symbol of badgeSymbols)assert.ok(parseProjectIconConfig(iconConfigFromBadge({...badgeDraftDefault,symbol,letter:symbol==="letter"?"ש":null})));
for(const ink of badgeInks)assert.ok(parseProjectIconConfig(iconConfigFromBadge({...badgeDraftDefault,ink})));
const legacy={...badgeDraftDefault,letter:null};
assert.deepEqual(parseProjectBadge(legacy),legacy);
for(const config of all){
 const fallback=legacyBadgeForIcon(config,legacy);
 assert.ok(fallback&&parseProjectBadge(fallback));
}
const rich=legacyBadgeForIcon(all[3],legacy)!;
assert.deepEqual(parseProjectBadge(rich)?.icon_config,all[3]);
const png=Buffer.from(await publicProjectPreviewImage("Icon fixture",rich).arrayBuffer());
assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
if(process.env.DRASHX_ICON_EVIDENCE){const {writeFile}=await import("node:fs/promises");await writeFile(process.env.DRASHX_ICON_EVIDENCE,png);}
console.log("Rich icon validation, 46 preset/randomized unique SVG instance IDs, legacy catalog compatibility and actual OG PNG passed.");
})().catch(err=>{console.error(err);process.exitCode=1;});
