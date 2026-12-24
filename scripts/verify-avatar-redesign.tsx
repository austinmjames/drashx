import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import sharp from "sharp";
import {GeminiAvatarArt, GeminiAvatarOptionArt, geminiAvatarConfig} from "../app/components/gemini-avatar-art";
import {renderAvatarSvgString} from "../app/components/gemini-avatar/AvatarSvg";
import {activeAvatarOptions,redesignedAvatar,blankCustomAvatar,parseCustomAvatar,randomCustomAvatar,hasAvatarRedesign,type CustomAvatarRecipe,type CustomAvatarKey} from "../lib/custom-avatar";
import {registrationCustomAvatar} from "../lib/registration-avatar";
const base=redesignedAvatar(blankCustomAvatar);
assert.deepEqual(parseCustomAvatar(base),base);
assert.equal(registrationCustomAvatar(JSON.stringify(base)),null);
assert.deepEqual(registrationCustomAvatar(JSON.stringify(base),true),base);
assert.equal(parseCustomAvatar({...base,eyeSpacing:null}),null);
assert.equal(parseCustomAvatar({...base,earSize:"invalid"}),null);assert.equal(parseCustomAvatar({...base,earShape:"invalid"}),null);
assert.equal(parseCustomAvatar({...base,faceShape:"diamond"})?.version,2);
assert.equal(parseCustomAvatar({...base,earShape:"pointed",earSize:"large"})?.version,2);
assert.equal(parseCustomAvatar({...base,extra:1}),null);
assert.equal(parseCustomAvatar({...base,presentation:"masculine"}),null);
const {mustache,...partial}=base;
assert.equal(parseCustomAvatar(partial),null);
let count=0;
for(const [field,values] of Object.entries(activeAvatarOptions) as [CustomAvatarKey,readonly string[]][]){
 for(const value of values){
  if(field==="presentation"&&value!=="neutral"||field==="accessory"&&value!=="none")continue;
  const config={...base,[field]:value} as CustomAvatarRecipe;
  assert(parseCustomAvatar(config),field+" "+value);
  const svg=renderToStaticMarkup(<GeminiAvatarArt recipe={config}/>);
  assert(svg.includes("<svg")&&!svg.includes("undefined"),field+" "+value);
  assert.match(svg,/data-portrait-foreground-scale="[^"]+" transform="translate\(128 58\) scale\([0-9.]+\) translate\(-128 -58\)"/,"camera framing must scale uniformly");
  const tile=renderToStaticMarkup(<GeminiAvatarOptionArt recipe={config} field={field} value={value}/>);
  assert(tile.includes("<svg")&&!tile.includes("undefined"),field+" "+value);
  count++;
 }
}
for(let i=0;i<100;i++){const r=randomCustomAvatar(base);assert(hasAvatarRedesign(r)&&parseCustomAvatar(r));}
const extras={...base,playful:"shoulder-duck",garment:"tallit",halo:"halo",wings:"angel-wings",audio:"earbuds",neckwear:"bow-tie-red"} as CustomAvatarRecipe;
const e=geminiAvatarConfig(extras).extras;
for(const v of ["shoulder-duck","tallit","halo","angel-wings","earbuds","bow-tie-red"])assert(e.includes(v as never));
const combos=[
 ["Face + eyes",{faceShape:"round",eyes:"wide",eyeColor:"pure-white",hair:"mid-fade",expression:"kissy-face",mouth:"full",freckles:"18-dark",ageAppearance:"youth"}],
 ["Fade and beard",{faceShape:"square",hair:"skin-fade-pomp",facialHair:"connected-beard",mustache:"classic-mustache",shirt:"blazer-open-shirt",shirtColor:"black"}],
 ["Kippah bald",{faceShape:"long",hair:"bald",headwear:"kippah",headwearColor:"blue",headwearSecondaryColor:"white",peyot:"long"}],
 ["Large kippah",{headwear:"kippah-large",hair:"taper-fade-curls",facialHair:"full-beard",mustache:"walrus-mustache",garment:"tallit"}],
 ["Habit",{headwear:"nun-veil",hair:"long",faceShape:"heart",shirt:"robe"}],
 ["Tichel",{headwear:"tichel",hair:"long",headwearColor:"burgundy",headwearSecondaryColor:"gold",shirt:"blouse"}],
 ["DX baseball",{hair:"locs",headwear:"baseball-cap",shirt:"hoodie",audio:"earbuds",playful:"shoulder-duck"}],
 ["Long hair",{hair:"shoulder-length",shirt:"v-neck",eyeSpacing:"wide",eyeColor:"pure-black",mole:"under-lip"}],
 ["Extras",{...extras,shirt:"suit-tie",shirtColor:"black",shirtSecondaryColor:"white"}],
 ["Hijab",{headwear:"hijab",headwearColor:"navy",headwearSecondaryColor:"white",shirt:"sweatshirt"}],
 ["Flat cap",{headwear:"flat-cap",hair:"mullet",facialHair:"stubble",ageAppearance:"middle-aged",neckwear:"necktie-red"}],
 ["Elder",{ageAppearance:"senior",hair:"textured-quiff",hairColor:"white",shirt:"clerical-shirt",glasses:"small-round"}],
 ] as const;
async function main(){
const rows=[];for(let i=0;i<combos.length;i++){const [label,patch]=combos[i];const r={...base,...patch} as CustomAvatarRecipe;assert(parseCustomAvatar(r),label);const svg=renderAvatarSvgString(geminiAvatarConfig(r),{idPrefix:"sheet-"+i,size:"256",title:"Avatar"});const x=(i%4)*260,y=Math.floor(i/4)*305;
 for(const [size,dx,dy] of [[220,20,0],[80,35,221],[40,150,242]])rows.push({input:await sharp(Buffer.from(svg)).resize(size,size).png().toBuffer(),left:x+dx,top:y+dy});
 rows.push({input:Buffer.from('<svg width="256" height="22"><text x="128" y="15" text-anchor="middle" font-family="sans-serif" font-size="14">'+label+'</text></svg>'),left:x,top:y+220});
}
await sharp({create:{width:1040,height:915,channels:4,background:"#e9edf5"}}).composite(rows).png().toFile("/tmp/avatar-redesign-contact.png");console.log(count,"active options rendered, strict decoder, registration gate, independent extras, 100 random combinations and 36 size renders PASS");}
void main().catch(e=>{console.error(e);process.exitCode=1;});
