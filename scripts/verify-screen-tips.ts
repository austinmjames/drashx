// First-visit tips: what is kept, and that the script before the first paint agrees with it (AUS-299).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {parseSeenTips,screenTipsInitScript,screenTipsKey,tipScreens,tipsLeft} from "../lib/screen-tips";
const early=(raw:string|null|undefined)=>{const dataset:Record<string,string>={};runInNewContext(screenTipsInitScript(),{document:{documentElement:{dataset}},localStorage:{getItem(key:string){assert.equal(key,screenTipsKey);if(raw===undefined)throw Error("blocked");return raw;}}});return dataset.tips;};
for(const raw of [null,"","{","null","[]",'{"seenGuides":"reader"}','{"seenGuides":["reader"]}','{"seenGuides":["map","nothing","timeline"],"hideAllGuides":false}','{"seenGuides":[],"hideAllGuides":true}','{"seenGuides":["reader","map","timeline","project"]}'])assert.equal(early(raw),tipsLeft(parseSeenTips(raw)),String(raw));
assert.equal(early(undefined),tipScreens.join(" "),"blocked storage still shows them");assert.equal(tipsLeft(parseSeenTips('{"seenGuides":["reader"]}')),"map timeline project","one tip never closes another");
const css=readFileSync("app/globals.css","utf8");for(const screen of tipScreens)assert(css.includes(`[data-tips~="${screen}"] [data-tip="${screen}"]`));
assert(readFileSync("app/layout.tsx","utf8").includes("screenTipsInitScript()"));
console.log("Screen tips PASS");
