import assert from 'node:assert/strict';
import sharp from 'sharp';
import {renderAvatarSvgString} from '../app/components/gemini-avatar/AvatarSvg';
import {geminiAvatarConfig} from '../app/components/gemini-avatar-art';
import {redesignedAvatar,blankCustomAvatar,activeAvatarOptions,parseCustomAvatar,type CustomAvatarRecipe} from '../lib/custom-avatar';
const base=redesignedAvatar(blankCustomAvatar);
const variants=[
 {skin:'fair',shirtColor:'burgundy',shirtSecondaryColor:'white',faceShape:'round'},
 {skin:'deep',shirtColor:'white',shirtSecondaryColor:'black',faceShape:'long'},
 {skin:'tan',shirtColor:'black',shirtSecondaryColor:'teal',faceShape:'square'},
] as const;
async function main(){
const cols=3,w=210,h=182,tiles:{input:Buffer;left:number;top:number}[]=[];
for(const [i,outfit] of activeAvatarOptions.shirt.entries()){
 for(const [j,patch] of variants.entries()){
  const r={...base,...patch,shirt:outfit,hair:'curly'} as CustomAvatarRecipe;assert(parseCustomAvatar(r),outfit);
  const svg=renderAvatarSvgString(geminiAvatarConfig(r),{size:220,idPrefix:'garment-'+i+'-'+j});assert(svg.includes('data-layer="outfit-front"')&&!svg.includes('undefined'));
  const full=await sharp(Buffer.from(svg)).png().toBuffer();const crop=await sharp(full).extract({left:0,top:125,width:220,height:95}).resize(190,82).png().toBuffer();
  tiles.push({input:crop,left:10+j*w,top:22+i*h});
  const small=await sharp(full).resize(68,68).png().toBuffer();tiles.push({input:small,left:71+j*w,top:105+i*h});
 }
 const label=Buffer.from('<svg width="630" height="22"><text x="315" y="15" font-size="13" font-family="sans-serif" text-anchor="middle">'+outfit+'</text></svg>');tiles.push({input:label,left:0,top:i*h});
}
await sharp({create:{width:w*cols,height:activeAvatarOptions.shirt.length*h,channels:4,background:'#eaedf4'}}).composite(tiles).png().toFile('/tmp/avatar-garment-contact.png');
console.log('PASS all',activeAvatarOptions.shirt.length,'active outfits × 3 contrasting skin/face/color combinations at full and 68px.');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
