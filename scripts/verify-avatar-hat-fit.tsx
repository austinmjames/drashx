import assert from 'node:assert/strict';
import sharp from 'sharp';
import {renderAvatarSvgString} from '../app/components/gemini-avatar/AvatarSvg';
import {geminiAvatarConfig} from '../app/components/gemini-avatar-art';
import {redesignedAvatar,blankCustomAvatar,activeAvatarOptions,parseCustomAvatar,type CustomAvatarRecipe} from '../lib/custom-avatar';
const base=redesignedAvatar(blankCustomAvatar);
const hairs=['bald','short','afro','curly','locs','long'] as const;
const faces=activeAvatarOptions.faceShape;
const WRAPS=['tichel','turban','nun-veil','headscarf','hijab','niqab','burqa'];
const CAPS=['baseball-cap','beanie','fedora','flat-cap','shtreimel','papal-mitre','biretta','kufi'];
const SKULLCAPS=['kippah','kippah-large','zucchetto'];
const EXACT_SCALP=['short','buzz-cut','side-part','slicked-back','mid-fade'];
// All supported combinations share the exact fixed anatomy and enforce the
// same coverage contract, including the styles not sampled in the contact sheet.
let checked=0;
for(const faceShape of faces)for(const headwear of activeAvatarOptions.headwear)for(const hair of activeAvatarOptions.hair){
 const recipe={...base,faceShape,headwear,hair,hairColor:"black"} as CustomAvatarRecipe;
 assert(parseCustomAvatar(recipe));
 const svg=renderAvatarSvgString(geminiAvatarConfig(recipe));
 assert.match(svg,/translate\(128 184\) scale\(1\.38 1\.14\) translate\(-128 -184\)" data-portrait-head-scale/);
 if(WRAPS.includes(headwear))assert(!svg.includes('data-hair-layer='),`concealed hair: ${headwear}/${hair}/${faceShape}`);
 if(CAPS.includes(headwear))assert(svg.includes('data-clip="below-brim"')&&svg.includes('data-clip="hat-side-locks"'));
 if(headwear==='none'&&EXACT_SCALP.includes(hair))assert.match(svg,/data-fit="scalp-attachment" data-hair-layer="front" clip-path="url\(#[^"]+-actual-face-clip\)"/,'actual scalp clipping: '+faceShape+'/'+hair);
 if(headwear==='none'&&hair==='taper-fade-curls')assert(svg.includes('data-hair-root="continuous"'),'tapered curls need a continuous root: '+faceShape);
 if(SKULLCAPS.includes(headwear)&&['bun','man-bun'].includes(hair))assert(svg.includes('data-fit="tucked-bun"'),'bun should sit behind head rather than pierce cap: '+faceShape+'/'+headwear);
 if(CAPS.includes(headwear)&&['afro','curly','taper-fade-curls'].includes(hair))assert.equal((svg.match(/data-fit="hat-temple-curls"/g)||[]).length,2,'visible roots below brim: '+faceShape+'/'+headwear+'/'+hair);
 checked++;
}
console.log("PASS",checked,"complete native headwear × hairstyle × face combinations with fixed geometry and coverage rules");
async function main(){
for(const faceShape of faces){
 const cols=hairs.length,w=116,h=104, labelW=100,tiles:{input:Buffer;left:number;top:number}[]=[];
 for(const [i,headwear] of activeAvatarOptions.headwear.entries()){
  for(const [j,hair] of hairs.entries()){
   const recipe={...base,faceShape,headwear,hair,hairColor:'vibrant-red',headwearColor:'navy',headwearSecondaryColor:'gold',skin:'medium'} as CustomAvatarRecipe;
   assert(parseCustomAvatar(recipe));
   const cfg=geminiAvatarConfig(recipe);const svg=renderAvatarSvgString(cfg,{size:100,idPrefix:'hat-'+faceShape+'-'+i+'-'+j});
   assert(!svg.includes('undefined')&&svg.includes('<svg'));
   if(['tichel','turban','nun-veil','headscarf','hijab','niqab','burqa'].includes(headwear))assert(!svg.includes('data-hair-layer='),'concealed hair rendered '+headwear);
   if(['baseball-cap','beanie','fedora','flat-cap','shtreimel','papal-mitre','biretta','kufi'].includes(headwear))assert(svg.includes('data-clip="below-brim"')&&svg.includes('data-clip="hat-side-locks"'),'missing hat aperture '+headwear);
   const png=await sharp(Buffer.from(svg)).resize(100,100).png().toBuffer();tiles.push({input:png,left:labelW+j*w+8,top:24+i*h});
  }
  const label=Buffer.from('<svg width="100" height="28"><text x="4" y="17" font-size="12" font-family="sans-serif">'+headwear+'</text></svg>');tiles.push({input:label,left:0,top:24+i*h+40});
 }
 for(const [j,hair] of hairs.entries())tiles.push({input:Buffer.from('<svg width="116" height="22"><text x="58" y="15" text-anchor="middle" font-size="12" font-family="sans-serif">'+hair+'</text></svg>'),left:labelW+j*w,top:0});
 await sharp({create:{width:labelW+w*cols,height:24+activeAvatarOptions.headwear.length*h,channels:4,background:'#eaedf4'}}).composite(tiles).png().toFile('/tmp/avatar-hat-'+faceShape+'.png');
}
console.log('PASS',faces.length*activeAvatarOptions.headwear.length*hairs.length,'hat-hair-face rendered cases');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
