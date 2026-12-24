import assert from "node:assert/strict";
import sharp from "sharp";
import {geminiAvatarConfig} from "../app/components/gemini-avatar-art";
import {renderAvatarSvgString} from "../app/components/gemini-avatar/AvatarSvg";
import {activeAvatarOptions,redesignedAvatar,blankCustomAvatar,parseCustomAvatar,type CustomAvatarRecipe} from "../lib/custom-avatar";
const base=redesignedAvatar(blankCustomAvatar);
function assertJawUnchanged(bald:Buffer,styled:Buffer,name:string){
 // Compare interior skin pixels of the lower face (excluding edges, eyes and
 // the forehead). This catches foreground strands cutting a notch in the chin.
 const w=120,skin=(x:number,y:number)=>{const i=(y*w+x)*4;return bald[i+3]===255&&bald[i]>bald[i+1]+12&&bald[i+1]>bald[i+2]+7;};
 let count=0,changed=0;
 for(let y=64;y<=92;y++)for(let x=33;x<=86;x++){
  if(![-2,-1,0,1,2].every(dx=>[-2,-1,0,1,2].every(dy=>skin(x+dx,y+dy))))continue;
  const i=(y*w+x)*4;count++;if([0,1,2].some(c=>Math.abs(bald[i+c]-styled[i+c])>6))changed++;
 }
 assert(count>100,`${name} baseline lower-face interior missing`);
 assert(changed<=Math.max(2,count*.005),`${name}: ${changed}/${count} interior jaw pixels changed with hairstyle`);
}
async function run(){const shapes=activeAvatarOptions.faceShape;const hairs=activeAvatarOptions.hair;
const bald=new Map<string,Buffer>();
for(const shape of shapes){
 const r={...base,faceShape:shape,hair:"bald",shirt:"t-shirt",shirtColor:"black",hairColor:"black"} as CustomAvatarRecipe;
 const svg=renderAvatarSvgString(geminiAvatarConfig(r),{idPrefix:"baseline-"+shape,size:120});
 bald.set(shape,await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer());
}
for(let group=0;group<3;group++){
 const rows=[];const w=128,h=142;const selected=hairs.slice(group*9,group*9+9);const labels=selected.map((id,x)=>({input:Buffer.from(`<svg width="${w}" height="24"><text x="64" y="15" text-anchor="middle" font-family="sans-serif" font-size="11">${id}</text></svg>`),left:(x+1)*w,top:0}));rows.push(...labels);
 for(let y=0;y<shapes.length;y++){rows.push({input:Buffer.from(`<svg width="${w}" height="${h}"><text x="64" y="64" text-anchor="middle" font-family="sans-serif" font-size="13">${shapes[y]}</text></svg>`),left:0,top:24+y*h});for(let x=0;x<selected.length;x++){
 const r={...base,faceShape:shapes[y],hair:selected[x],shirt:"t-shirt",shirtColor:"black",hairColor:"black"} as CustomAvatarRecipe; assert(parseCustomAvatar(r),`${shapes[y]} ${selected[x]}`); const cfg=geminiAvatarConfig(r);assert(selected[x]==="bald"?cfg.hairstyle==="none":cfg.hairstyle!=="none"); const svg=renderAvatarSvgString(cfg,{idPrefix:`sheet-${y}-${x}`,size:120});const png=await sharp(Buffer.from(svg)).resize(120,120).png().toBuffer();
 assertJawUnchanged(bald.get(shapes[y])!,await sharp(png).ensureAlpha().raw().toBuffer(),`${shapes[y]} ${selected[x]}`);
 rows.push({input:png,left:(x+1)*w+4,top:24+y*h+4});
 }}
 await sharp({create:{width:(selected.length+1)*w,height:24+shapes.length*h,channels:4,background:'#f4f4f4'}}).composite(rows).png().toFile(`/tmp/hair-fit-${process.argv[2]||'before'}-${group}.png`);
}}
void run().then(()=>console.log("PASS all 162 face/hairstyle combinations, actual native recipe, rasterized portrait and unchanged lower-face interior")).catch(e=>{console.error(e);process.exitCode=1});
