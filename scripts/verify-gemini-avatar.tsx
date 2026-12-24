import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {GeminiAvatarArt,GeminiAvatarOptionArt,geminiAvatarConfig} from "../app/components/gemini-avatar-art";
import {renderAvatarSvgString} from "../app/components/gemini-avatar/AvatarSvg";
import {blankExpandedAvatar,studioAvatar,studioAvatarOptions,parseCustomAvatar,type CustomAvatarRecipe,type CustomAvatarKey} from "../lib/custom-avatar";

const initial=studioAvatar(blankExpandedAvatar);
const baseline=studioAvatar({...blankExpandedAvatar,hair:"short",facialHair:"full-beard",headwear:"none",shirt:"suit-open",lipstick:"lipstick",earrings:"stud",necklace:"cross"});
function art(r:CustomAvatarRecipe){return renderAvatarSvgString(geminiAvatarConfig(r),{idPrefix:"qa",size:256,title:"Avatar"});}
function clean(markup:string){assert(!/\b(?:NaN|Infinity|undefined)\b|<script\b|<foreignObject\b|\son\w+=|(?:href|src)="https?:/i.test(markup));const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);for(const ref of markup.matchAll(/url\(#([^)]*)\)/g))assert(ids.includes(ref[1]),"missing local SVG id "+ref[1]);}
assert.equal(geminiAvatarConfig(initial).hairstyle,"none");
assert.equal(geminiAvatarConfig(initial).beard,"none");
assert.equal(geminiAvatarConfig(initial).headwear,"none");
assert.equal(geminiAvatarConfig({...baseline,presentation:"feminine"}).beard,"none");
assert.equal(geminiAvatarConfig({...baseline,presentation:"masculine"}).lipstickColor,"none");
assert.equal(geminiAvatarConfig({...baseline,presentation:"neutral"}).lipstickColor,"rose");
assert(!geminiAvatarConfig({...baseline,shirt:"clerical-shirt",neckwear:"bow-tie"}).extras.includes("bow-tie"));
assert(!geminiAvatarConfig({...baseline,shirt:"suit-tie",neckwear:"none"}).extras.includes("necktie"));
const combos:CustomAvatarRecipe[]=[initial,baseline];
for(const [key,values] of Object.entries(studioAvatarOptions) as [CustomAvatarKey,readonly string[]][]){
 for(const value of values){
  if(key==="accessory"&&value!=="none")continue;
  const recipe={...baseline,[key]:value} as CustomAvatarRecipe;
  assert(parseCustomAvatar(recipe),key+"="+value);
  clean(art(recipe));clean(renderToStaticMarkup(<GeminiAvatarOptionArt recipe={recipe} field={key} value={value}/>));
  combos.push(recipe);
 }
}
const distinctFields:(keyof typeof studioAvatarOptions)[]=["faceShape","skin","eyes","nose","expression","hair","facialHair","glasses","headwear","shirt","shirtColor","shirtSecondaryColor","freckles"];
for(const key of distinctFields){
 const examples=key==="expression"?["smile","straight-face","smirk","open-smile"]:studioAvatarOptions[key].filter(value=>!["automatic","none"].includes(value));
 const svgs=examples.map(value=>art({...baseline,[key]:value} as CustomAvatarRecipe));
 assert(new Set(svgs).size>=Math.ceil(examples.length*.65),key+" option visuals collapsed");
}
const markup=renderToStaticMarkup(<><GeminiAvatarArt recipe={baseline}/><GeminiAvatarArt recipe={baseline}/><GeminiAvatarOptionArt recipe={baseline} field="hair" value="short"/></>);
clean(markup);
assert(markup.includes('data-avatar-renderer="gemini"'));
assert(!art({...baseline,headwear:'<script>alert(1)</script>'} as unknown as CustomAvatarRecipe).includes("<script"));
console.log("Gemini portrait projection:",combos.length,"native recipes, isolated tiles, ID uniqueness, default, styling restrictions and injection boundary PASS");
