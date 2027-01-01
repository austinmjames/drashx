import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {decodeChoice} from "../lib/analytics-choice";
import {analyticsNoticeVersion} from "../lib/analytics-privacy";
import {decodeFeatureUse,featureAreas,featureWeeks,mayCountUse} from "../lib/feature-use";

const key="k".repeat(40),agent="Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile Safari/604.1";
const may=(headers:Record<string,string>={},choice:string|null="basic",k:string|null=key)=>mayCountUse({key:k??undefined,choice,header:name=>({"user-agent":agent,...headers} as Record<string,string>)[name]??null});
assert(may());assert(may({},"allow"));
// Only a current yes counts. A refusal stays a refusal when the notice changes or the answer expires, and so does silence.
const now=Date.now(),answer=(value:string|undefined)=>may({},decodeChoice(value,now)?.choice??null),v=analyticsNoticeVersion;
assert(answer(`${v}.basic.${now-1000}`));assert(answer(`${v}.allow.${now-1000}`));
for(const value of [undefined,"","nonsense",`${v}.decline.${now-1000}`,`${v-1}.decline.${now-1000}`,`${v+1}.decline.${now-1000}`,`${v}.decline.1`,`${v}.basic.1`,`${v-1}.allow.${now-1000}`,`${v}.allow.${now+9e9}`])assert.equal(answer(value),false,String(value));
for(const no of [may({},null),may({},"basic",null),may({},"basic","short"),may({},"decline"),may({"sec-gpc":"1"}),may({dnt:"1"}),may({"next-action":"abc"}),may({"sec-purpose":"prefetch;prerender"}),may({purpose:"prefetch"}),may({"user-agent":""}),may({"user-agent":"Mozilla/5.0 (compatible; Googlebot/2.1)"}),may({"user-agent":"curl/8"})])assert.equal(no,false);

const areas={reader:120,maps:null,timeline:15},good={enabled:true,from:"2026-11-30",to:"2026-12-27",areas};
assert.deepEqual(decodeFeatureUse(good,4)?.rows,[{area:"reader",uses:120},{area:"timeline",uses:15},{area:"maps",uses:null}]);
for(const bad of [null,[],{...good,enabled:false},{...good,to:"2026-12-26"},{...good,areas:{quran:20}},{...good,areas:{reader:9}},{...good,areas:{reader:1.5}},{...good,areas:null}])assert.equal(decodeFeatureUse(bad,4),null);
assert.deepEqual([7,30,90,365,null].map(featureWeeks),[1,4,13,52,4]);

// The database accepts exactly these areas, and the counter sends nothing but the area and the server key.
const sql=readFileSync("supabase/migrations/20270101033400_feature_use_counts.sql","utf8");
const list=Object.keys(featureAreas).map(a=>`'${a}'`).join(",");
assert.equal(sql.split(`(${list})`).length,3);
const server=readFileSync("lib/feature-use-server.ts","utf8");
assert(server.includes("body:JSON.stringify({p_area:area,p_key:key})"));
assert(server.includes('if(!key||process.env.VERCEL_ENV!=="production")return;'));
assert(!/authorization|x-forwarded-for|referer|console\./i.test(server));
// The key is for the server only: no browser file may name it or import the counter.
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(`${dir}/${e.name}`):/\.tsx?$/.test(e.name)?[`${dir}/${e.name}`]:[]);
const users=[...files("app"),...files("lib")].filter(f=>f!=="lib/feature-use-server.ts").map(f=>[f,readFileSync(f,"utf8")]).filter(([,t])=>/feature-use-server|FEATURE_USE_KEY/.test(t));
assert.equal(users.length,17);
for(const [file,text] of users)assert(!/^\s*["']use client["']/.test(text)&&!text.includes("FEATURE_USE_KEY"),file);
// Works read by section are the same areas as works read by chapter, and the count comes before Export chooses between them.
const page=(path:string)=>readFileSync(`app/${path}/page.tsx`,"utf8"),exported=page("projects/[slug]/export");
assert.equal(exported.split('await countFeatureUse("export")').length,2);
assert(exported.indexOf('access.kind === "missing"')<exported.indexOf('await countFeatureUse("export")')&&exported.indexOf('await countFeatureUse("export")')<exported.indexOf("if(sectionTarget&&"));
for(const [path,area] of [["read/sections/[work]/[[...segments]]","reader"],["projects/[slug]/sections/[work]/[[...segments]]","editor"],["read/[book]/[chapter]/edition/[edition]","reader"]])assert(page(path).includes(`await countFeatureUse("${area}")`),path);
console.log("Feature use: who is counted, what is sent, report rules and database areas PASS");
