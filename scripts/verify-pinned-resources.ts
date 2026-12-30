// Pinned Resources (AUS-294): saved choices are read safely and stay within the limit.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {atResource,parsePinnedResources,pinnableResources,pinnedResourcesLimit,togglePinnedResource} from "../lib/pinned-resources";
const ids=(raw:string|null)=>parsePinnedResources(raw).map(item=>item.id);
for(const bad of [null,"","{","{}","null","7",'"maps"','["__proto__",1,null]'])assert.deepEqual(ids(bad),[],String(bad));
assert.deepEqual(ids('["timeline","maps","maps","gone"]'),["maps","timeline"]);
let raw:string|null=null;for(const item of pinnableResources)raw=togglePinnedResource(raw,item.id);
assert.equal(ids(raw).length,pinnedResourcesLimit);assert(pinnableResources.length>pinnedResourcesLimit);
raw=togglePinnedResource(raw,pinnableResources[0].id);assert.equal(ids(raw).length,pinnedResourcesLimit-1);
raw=togglePinnedResource(raw,"concordance");assert(ids(raw).includes("concordance"));
assert(atResource("/research/maps","/research/maps")&&atResource("/research/topics","/research/topics/love")&&!atResource("/research/maps","/research/maps-timelines"));
// Every shortcut is on the Resources page, under the same name.
const page=readFileSync("app/research/resources/page.tsx","utf8");
for(const {href,label} of pinnableResources)assert(page.includes(`{href:"${href}",label:"${label}"`),label);
console.log("Pinned resources: safe reading, limit, page match PASS");
