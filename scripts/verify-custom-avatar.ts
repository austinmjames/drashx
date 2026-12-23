import assert from "node:assert/strict";
import { customAvatarOptions,defaultCustomAvatar,parseCustomAvatar,randomCustomAvatar,type CustomAvatarKey } from "../lib/custom-avatar";
import { parseAvatarSelection,isCustomAvatar } from "../lib/avatar-selection";
import {defaultAvatar} from "../lib/avatar-options";
import {memberAvatars} from "../lib/collaboration-identity";
import {profilePreview,emptyDraft,publishedPreview} from "../lib/public-profile";

assert.deepEqual(parseCustomAvatar(defaultCustomAvatar),defaultCustomAvatar);
const keys=Object.keys(customAvatarOptions) as CustomAvatarKey[];
for(const key of keys)for(const value of customAvatarOptions[key])assert(parseCustomAvatar({...defaultCustomAvatar,[key]:value}),key+" / "+value);
for(const headwear of customAvatarOptions.headwear)for(const presentation of customAvatarOptions.presentation)
 assert(parseCustomAvatar({...defaultCustomAvatar,headwear,presentation,hair:"sidelocks",facialHair:"full-beard"}));
for(const bad of [null,[],{...defaultCustomAvatar,version:2},{...defaultCustomAvatar,kind:"unknown"},{...defaultCustomAvatar,headwear:"<svg>"},{...defaultCustomAvatar,skin:"https://example.test"},{...defaultCustomAvatar,religion:"private"},{...defaultCustomAvatar,presentation:null},{...defaultCustomAvatar,eyes:["round"]}])
 assert.equal(parseCustomAvatar(bad),null);
const preserved={...defaultCustomAvatar,headwear:"turban" as const,headwearColor:"gold" as const};
const randomized=randomCustomAvatar(preserved,()=>.9);
assert(parseCustomAvatar(randomized));assert.equal(randomized.headwear,"turban");assert.equal(randomized.headwearColor,"gold");
assert.notDeepEqual(randomized,preserved);
assert.deepEqual(parseAvatarSelection(defaultAvatar),defaultAvatar);
assert(isCustomAvatar(parseAvatarSelection(randomized)));assert(!isCustomAvatar(parseAvatarSelection(defaultAvatar)));
const d={...emptyDraft,avatar_style:randomized,show_avatar_public:false,show_avatar_project:true};
assert.equal(profilePreview(d).avatar,undefined);assert.deepEqual(memberAvatars([{user_id:"fixture",avatar_style:randomized}]).get("fixture"),randomized);
assert.deepEqual(publishedPreview({...d}).avatar,randomized);
console.log("Versioned illustrated recipe allowlist, independent choices, safe randomize, preset compatibility and privacy passed.");
