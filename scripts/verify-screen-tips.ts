// First-visit tips: what is kept on the device, and the steps (AUS-299).
import assert from "node:assert/strict";
import {hideAllTips,markTipsSeen,parseSeenTips,resetTips,tipScreens,tipsWanted,tipSteps} from "../lib/screen-tips";
const none={seenGuides:[],hideAllGuides:false};
for(const raw of [null,"","{","null","[]",'{"seenGuides":"reader"}','{"seenGuides":["nothing"],"hideAllGuides":"yes"}'])assert.deepEqual(parseSeenTips(raw),none,String(raw));
let kept:string|null=null;Object.assign(globalThis,{localStorage:{getItem:()=>kept,setItem:(_:string,value:string)=>{kept=value;}}});
markTipsSeen("map");markTipsSeen("map");assert.deepEqual(parseSeenTips(kept).seenGuides,["map"]);assert.deepEqual(tipScreens.filter(tipsWanted),["reader","timeline","project"],"one screen never closes another");
hideAllTips();assert.deepEqual(tipScreens.filter(tipsWanted),[]);assert.deepEqual(parseSeenTips(kept).seenGuides,["map"]);resetTips();assert.deepEqual(tipScreens.filter(tipsWanted),[...tipScreens]);
Object.assign(globalThis,{localStorage:{getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}}});markTipsSeen("reader");assert(!tipsWanted("reader"),"blocked storage lasts for the page");
for(const steps of Object.values(tipSteps)){assert(steps.length>1&&steps.length<=4);for(const step of steps)assert(step.text.length<=60&&step.text.endsWith(".")&&step.target.startsWith("main "));}
console.log("Screen tips PASS");
