import assert from "node:assert/strict";
import {decodeProfileFollowState,safePrivateCount} from "../lib/profile-follow";
assert.deepEqual(decodeProfileFollowState({following:true,mutual:true,can_follow:true}),{following:true,mutual:true,canFollow:true});
assert.deepEqual(decodeProfileFollowState({following:false,mutual:false,can_follow:false}),{following:false,mutual:false,canFollow:false});
for(const input of [undefined,null,[],{},true,{following:false,mutual:true,can_follow:true},{following:true,mutual:true,can_follow:"true"}])assert.equal(decodeProfileFollowState(input),null);
for(const value of [0,1,"0","140"])assert.equal(safePrivateCount(value),Number(value));
for(const value of [-1,1.1,NaN,Infinity,"x","1.2","-1",null,Number.MAX_SAFE_INTEGER+1])assert.equal(safePrivateCount(value),null);
console.log("Follow state and private aggregate parsing fail closed.");
