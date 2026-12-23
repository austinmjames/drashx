import assert from "node:assert/strict";
import { customAvatarOptions,customAvatarLabel,defaultCustomAvatar,defaultExpandedAvatar,expandedAvatar,legacyAvatarOptions,priorExpandedAvatarOptions,parseCustomAvatar,randomCustomAvatar,type CustomAvatarKey } from "../lib/custom-avatar";
import { parseAvatarSelection,isCustomAvatar } from "../lib/avatar-selection";
import {defaultAvatar} from "../lib/avatar-options";
import {memberAvatars} from "../lib/collaboration-identity";
import {profilePreview,emptyDraft,publishedPreview} from "../lib/public-profile";

assert.deepEqual(parseCustomAvatar(defaultCustomAvatar),defaultCustomAvatar);
assert.equal(defaultExpandedAvatar.presentation,"neutral");assert.deepEqual(["masculine","feminine","neutral"].map(v=>customAvatarLabel(v,"presentation")),["Male","Female","Unspecified"]);
const keys=Object.keys(customAvatarOptions) as CustomAvatarKey[];
for(const key of keys)for(const value of customAvatarOptions[key])assert(parseCustomAvatar({...defaultExpandedAvatar,[key]:value}),key+" / "+value);
assert.deepEqual(expandedAvatar(defaultCustomAvatar),defaultExpandedAvatar);
const prior=Object.fromEntries(Object.entries(defaultExpandedAvatar).filter(([key])=>key==="kind"||key==="version"||Object.hasOwn(priorExpandedAvatarOptions,key)));assert.deepEqual(parseCustomAvatar(prior),prior);assert.deepEqual(expandedAvatar(parseCustomAvatar(prior)!),defaultExpandedAvatar);
assert.equal(parseCustomAvatar({...prior,peyot:"long"}),null);assert.equal(parseCustomAvatar({...prior,background:"gradient-ocean"}),null);
for(const key of Object.keys(legacyAvatarOptions) as (keyof typeof legacyAvatarOptions)[])for(const value of legacyAvatarOptions[key])assert(parseCustomAvatar({...defaultCustomAvatar,[key]:value}));
for(const headwear of customAvatarOptions.headwear)for(const presentation of customAvatarOptions.presentation)
 assert(parseCustomAvatar({...defaultExpandedAvatar,headwear,presentation,hair:"sidelocks",facialHair:"full-beard"}));
for(const bad of [null,[],{...defaultCustomAvatar,version:2},{...defaultExpandedAvatar,version:1},{...defaultExpandedAvatar,faceShape:"<svg>"},{...defaultExpandedAvatar,expression:null},{...defaultCustomAvatar,shirt:"tallit"},{...defaultCustomAvatar,kind:"unknown"},{...defaultCustomAvatar,headwear:"<svg>"},{...defaultCustomAvatar,skin:"https://example.test"},{...defaultCustomAvatar,religion:"private"},{...defaultCustomAvatar,presentation:null},{...defaultCustomAvatar,eyes:["round"]}])
 assert.equal(parseCustomAvatar(bad),null);
const preserved={...defaultCustomAvatar,headwear:"turban" as const,headwearColor:"gold" as const};
const randomized=randomCustomAvatar(preserved,()=>.9);
assert(parseCustomAvatar(randomized));assert.equal(randomized.headwear,"turban");assert.equal(randomized.headwearColor,"gold");
assert.notDeepEqual(randomized,preserved);
const explicit={...defaultExpandedAvatar,shirt:"tallit" as const,headwear:"kippah" as const};
for(let i=0;i<100;i++){const r=randomCustomAvatar(explicit,()=>i/100);assert.equal(r.shirt,"tallit");assert.equal(r.headwear,"kippah");assert(!["tallit","kittel","pastor-robe","clerical-shirt","cassock","missionary-shirt","thobe","abaya","burqa"].includes(randomCustomAvatar(defaultExpandedAvatar,()=>i/100).shirt));}
assert(parseCustomAvatar({...defaultExpandedAvatar,shirt:"missionary-shirt",headwear:"hijab",presentation:"neutral",faceShape:"heart",expression:"happy"}));
assert.deepEqual(parseAvatarSelection(defaultAvatar),defaultAvatar);
assert(isCustomAvatar(parseAvatarSelection(randomized)));assert(!isCustomAvatar(parseAvatarSelection(defaultAvatar)));
const d={...emptyDraft,avatar_style:randomized,show_avatar_public:false,show_avatar_project:true};
assert.equal(profilePreview(d).avatar,undefined);assert.deepEqual(memberAvatars([{user_id:"fixture",avatar_style:randomized}]).get("fixture"),randomized);
assert.deepEqual(publishedPreview({...d}).avatar,randomized);
console.log("Versioned illustrated recipe allowlist, independent choices, safe randomize, preset compatibility and privacy passed.");
