import assert from "node:assert/strict";
import {defaultCustomAvatar,defaultExpandedAvatar,slottedAvatar,studioAvatar} from "../lib/custom-avatar";
import {registrationCustomAvatar} from "../lib/registration-avatar";
const recipe=slottedAvatar({...defaultExpandedAvatar,freckles:"many"});
assert.deepEqual(registrationCustomAvatar(JSON.stringify(recipe)),recipe);
assert.deepEqual(registrationCustomAvatar(JSON.stringify({...recipe,freckles:"24-dark",hair:"mohawk",audio:"headphones"})),{...recipe,freckles:"24-dark",hair:"mohawk",audio:"headphones"});
for(const malformed of [null,"",{},JSON.stringify(defaultCustomAvatar),JSON.stringify(defaultExpandedAvatar),JSON.stringify(studioAvatar(recipe)),JSON.stringify({...recipe,freckles:"25-dark"}),JSON.stringify({...recipe,user_id:"x"}),JSON.stringify({...recipe,audio:["headphones","hearing-aid"]}),"x".repeat(4097)])assert.equal(registrationCustomAvatar(malformed),null);
console.log("Registration recipe validation: current full builder only, no identity injection or malformed choices PASS");
