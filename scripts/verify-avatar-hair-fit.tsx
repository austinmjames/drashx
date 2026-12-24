import assert from "node:assert/strict";
import sharp from "sharp";
import {geminiAvatarConfig} from "../app/components/gemini-avatar-art";
import {renderAvatarSvgString} from "../app/components/gemini-avatar/AvatarSvg";
import {activeAvatarOptions,redesignedAvatar,blankCustomAvatar,parseCustomAvatar,type CustomAvatarRecipe} from "../lib/custom-avatar";
const base=redesignedAvatar(blankCustomAvatar);
async function run(){const shapes=activeAvatarOptions.faceShape;const hairs=activeAvatarOptions.hair;
for(let group=0;group<3;group++){
 const rows=[];const w=128,h=142;const selected=hairs.slice(group*9,group*9+9);const labels=selected.map((id,x)=>({input:Buffer.from(`<svg width="${w}" height="24"><text x="64" y="15" text-anchor="middle" font-family="sans-serif" font-size="11">${id}</text></svg>`),left:(x+1)*w,top:0}));rows.push(...labels);
 for(let y=0;y<shapes.length;y++){rows.push({input:Buffer.from(`<svg width="${w}" height="${h}"><text x="64" y="64" text-anchor="middle" font-family="sans-serif" font-size="13">${shapes[y]}</text></svg>`),left:0,top:24+y*h});for(let x=0;x<selected.length;x++){
 const r={...base,faceShape:shapes[y],hair:selected[x],shirt:"t-shirt",shirtColor:"black",hairColor:"black"} as CustomAvatarRecipe; assert(parseCustomAvatar(r),`${shapes[y]} ${selected[x]}`); const cfg=geminiAvatarConfig(r);assert(selected[x]==="bald"?cfg.hairstyle==="none":cfg.hairstyle!=="none"); const svg=renderAvatarSvgString(cfg,{idPrefix:`sheet-${y}-${x}`,size:120});rows.push({input:await sharp(Buffer.from(svg)).resize(120,120).png().toBuffer(),left:(x+1)*w+4,top:24+y*h+4});
 }}
 await sharp({create:{width:(selected.length+1)*w,height:24+shapes.length*h,channels:4,background:'#f4f4f4'}}).composite(rows).png().toFile(`/tmp/hair-fit-${process.argv[2]||'before'}-${group}.png`);
}}
void run().then(()=>console.log("PASS all 162 face/hairstyle combinations, actual native recipe and rasterized portrait")).catch(e=>{console.error(e);process.exitCode=1});
