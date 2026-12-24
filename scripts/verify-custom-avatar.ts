import assert from "node:assert/strict";
import { customAvatarOptions,customAvatarLabel,defaultCustomAvatar,defaultExpandedAvatar,expandedAvatar,legacyAvatarOptions,priorExpandedAvatarOptions,parseCustomAvatar,randomCustomAvatar,avatarOptionAllowed,sanitizeCustomAvatar,lipFullness,withAvatarLipFullness,slottedAvatarOptions,slottedAvatar,hasAvatarSlots,studioAvatar,studioAvatarOptions,avatarAccessorySlots,avatarNeckwearAllowed } from "../lib/custom-avatar";
import { parseAvatarSelection,isCustomAvatar } from "../lib/avatar-selection";
import {defaultAvatar} from "../lib/avatar-options";
import {memberAvatars} from "../lib/collaboration-identity";
import {profilePreview,emptyDraft,publishedPreview} from "../lib/public-profile";

assert.deepEqual(parseCustomAvatar(defaultCustomAvatar),defaultCustomAvatar);
assert.equal(defaultExpandedAvatar.presentation,"neutral");assert.deepEqual(["masculine","feminine","neutral"].map(v=>customAvatarLabel(v,"presentation")),["Male","Female","Unspecified"]);
const keys=Object.keys(customAvatarOptions) as (keyof typeof customAvatarOptions)[];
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

// New choices permitted only on detailed v2; legacy stored values decode unchanged.
assert(parseCustomAvatar({...defaultExpandedAvatar,headwear:"kippah-large",background:"gradient-rainbow"}));
assert.equal(parseCustomAvatar({...defaultCustomAvatar,headwear:"kippah-large"}),null);
assert.equal(parseCustomAvatar({...prior,background:"gradient-rainbow"}),null);
assert.equal(customAvatarLabel("nun-veil","headwear"),"Habit");
assert.equal(customAvatarLabel("kippah","headwear"),"Kippah (small)");
assert.equal(customAvatarLabel("kippah-large","headwear"),"Kippah (large)");
assert.equal(customAvatarLabel("gradient-rainbow","background"),"Rainbow");
for(const v of ["niqab","burqa","hijab","tichel","nun-veil"]){assert(!avatarOptionAllowed("headwear",v,"masculine"));assert(avatarOptionAllowed("headwear",v,"feminine"));assert(avatarOptionAllowed("headwear",v,"neutral"));}
for(const v of ["shtreimel","papal-mitre","kufi","biretta","zucchetto"]){assert(!avatarOptionAllowed("headwear",v,"feminine"));assert(avatarOptionAllowed("headwear",v,"masculine"));assert(avatarOptionAllowed("headwear",v,"neutral"));}
for(const v of ["turban","headscarf","kippah","kippah-large","fedora"])for(const gender of customAvatarOptions.presentation)assert(avatarOptionAllowed("headwear",v,gender));
for(const v of ["abaya","burqa"])assert(!avatarOptionAllowed("shirt",v,"masculine"));
for(const v of ["kittel","missionary-shirt","thobe","cassock"])assert(!avatarOptionAllowed("shirt",v,"feminine"));
const incompatible={...defaultExpandedAvatar,presentation:"masculine" as const,headwear:"niqab" as const,shirt:"abaya" as const};
assert.deepEqual(parseCustomAvatar(incompatible),incompatible);
const cleaned=sanitizeCustomAvatar(incompatible);assert.equal(cleaned.headwear,"none");assert.equal(cleaned.shirt,"button-up");assert.equal(incompatible.headwear,"niqab");
assert.equal(lipFullness("smile"),"neutral");
assert.equal(withAvatarLipFullness({...defaultExpandedAvatar,mouth:"smile"},"full").expression,"happy");
assert.equal(withAvatarLipFullness({...defaultExpandedAvatar,expression:"surprised"},"thin").expression,"surprised");
console.log("Gender-compatible rendered options, preserved old recipe decode, kippah variants, muted rainbow and expression-owned lip fullness PASS");

const oldAccessory={...defaultExpandedAvatar,shirt:"button-up" as const,accessory:"headphones" as const};
assert.deepEqual(parseCustomAvatar(oldAccessory),oldAccessory);
const upgraded=slottedAvatar(oldAccessory);assert(hasAvatarSlots(upgraded));assert.equal(upgraded.accessory,"none");assert.equal(upgraded.audio,"headphones");assert.deepEqual(avatarAccessorySlots(oldAccessory),avatarAccessorySlots(upgraded));
const paired={...upgraded,audio:"headphones" as const,neckwear:"necktie" as const,badge:"name-badge" as const,hairAccessory:"hair-clip" as const,earrings:"gauge-large" as const};
assert.deepEqual(parseCustomAvatar(paired),paired);
for(const field of ["audio","neckwear","badge","hairAccessory","earrings"] as const)for(const value of slottedAvatarOptions[field])assert(parseCustomAvatar({...paired,[field]:value}),field+" / "+value);
assert.equal(parseCustomAvatar({...oldAccessory,earrings:"gauge-large"}),null);
const {badge,...partialSlots}=paired;assert.equal(badge,"name-badge");assert.equal(parseCustomAvatar(partialSlots),null);assert.equal(parseCustomAvatar({...paired,accessory:"headphones"}),null);assert.equal(parseCustomAvatar({...paired,audio:["headphones","hearing-aid"]}),null);
assert.equal(avatarNeckwearAllowed({...paired,shirt:"clerical-shirt"},"necktie"),false);
assert.equal(avatarNeckwearAllowed({...paired,headwear:"niqab"},"bow-tie"),false);
assert.equal(avatarNeckwearAllowed(paired,"necktie"),true);
const randomizedSlots=randomCustomAvatar(paired,()=>.2);assert.deepEqual(avatarAccessorySlots(randomizedSlots),avatarAccessorySlots(paired));
assert.equal(slottedAvatar({...defaultExpandedAvatar,shirt:"missionary-shirt"}).badge,"name-badge");
console.log("Independent accessory slot roundtrip, legacy mapping, exclusivity, tied garment compatibility, medium/large gauges and randomize preservation PASS");

for(const hair of ["mohawk","mullet","man-bun"] as const)for(const hairColor of ["vibrant-red","pink","blue","green","black-red","black-pink","black-blue","black-green"] as const)assert(parseCustomAvatar({...paired,hair,hairColor}));
assert.equal(parseCustomAvatar({...defaultExpandedAvatar,hair:"mohawk"}),null);
assert.equal(parseCustomAvatar({...defaultExpandedAvatar,hairColor:"black-blue"}),null);
assert(!avatarOptionAllowed("hair","man-bun","feminine"));assert(avatarOptionAllowed("hair","man-bun","neutral"));assert(avatarOptionAllowed("hair","mohawk","feminine"));assert(avatarOptionAllowed("hair","mullet","feminine"));
assert.equal(customAvatarLabel("red","hairColor"),"Natural red");
assert.equal(customAvatarLabel("vibrant-red","hairColor"),"Vibrant red");
console.log("Gated new Mohawk, mullet, man bun and eight vivid/two-tone colors preserve legacy natural IDs PASS");

for(const freckles of slottedAvatarOptions.freckles)assert(parseCustomAvatar({...paired,freckles}));
assert.equal(parseCustomAvatar({...defaultExpandedAvatar,freckles:"6-light"}),null);
assert.equal(parseCustomAvatar({...paired,freckles:"25-dark"}),null);
assert.deepEqual(slottedAvatar({...defaultExpandedAvatar,freckles:"many"}).freckles,"many");
console.log("New freckle choices gated to complete slotted recipes; old options preserved PASS");

const studio=studioAvatar(paired);
assert.deepEqual(parseCustomAvatar(studio),studio);
assert.deepEqual(parseCustomAvatar(paired),paired);
assert.deepEqual(parseCustomAvatar({...studio,shirtColor:"black",shirtSecondaryColor:"white",glasses:"aviator-shades",headwear:"flat-cap",expression:"open-smile"}),{...studio,shirtColor:"black",shirtSecondaryColor:"white",glasses:"aviator-shades",headwear:"flat-cap",expression:"open-smile"});
assert.equal(parseCustomAvatar({...paired,glasses:"aviator"}),null);
assert.equal(parseCustomAvatar({...studio,shirtSecondaryColor:"#ffffff"}),null);
assert.equal(parseCustomAvatar({...studio,extra:true}),null);
for(const key of ["shirtColor","shirtSecondaryColor","glasses","headwear","expression"] as const)for(const choice of studioAvatarOptions[key])assert(parseCustomAvatar({...studio,[key]:choice}));
console.log("Studio extension strict enum roundtrip, legacy recipe compatibility, no unknown fields PASS");
