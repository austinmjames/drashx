import assert from "node:assert/strict";
import sharp from "sharp";
import {renderAvatarSvgString,renderOptionThumbnailSvg} from "../app/components/gemini-avatar/AvatarSvg";
import {geminiAvatarConfig} from "../app/components/gemini-avatar-art";
import {blankCustomAvatar,redesignedAvatar} from "../lib/custom-avatar";
async function main(){
const base=geminiAvatarConfig(redesignedAvatar(blankCustomAvatar));
const flat={...base,background:"soft-slate",hairstyle:"curly-short",hairToneStyle:"solid"} as typeof base;
const svg=renderAvatarSvgString(flat,{idPrefix:"flat-proof"});
assert.match(svg,/data-portrait-skin-fill[^>]+fill="#[\da-f]{6}"/i);
assert.match(svg,/data-avatar-background-art[^>]+fill="#DDE4EA"/);
assert(!svg.includes('id="flat-proof-face"')&&!svg.includes('id="flat-proof-hair"')&&!svg.includes('nose-light')&&!svg.includes('id="flat-proof-sclera"'));
assert.match(renderOptionThumbnailSvg("background","soft-slate",flat,"thumb-proof"),/fill="#DDE4EA"/);
assert.match(renderAvatarSvgString({...flat,hairToneStyle:"ombre",background:"vibrant-rainbow"},{idPrefix:"rainbow-proof"}),/id="rainbow-proof-hair"/);
for(const faceShape of ["round","heart","diamond","long","oval","square"] as const){
 for(const hairstyle of ["curly-short","side-part","crew-cut","long-wavy","none"] as const){
  const result=renderAvatarSvgString({...flat,faceShape,hairstyle});
  const raster=await sharp(Buffer.from(result)).resize(128,128).png().toBuffer();
  assert(raster.length>1000);
 }
}
console.log("Flat face and solid hair artwork, selected gradient preservation, background thumbnail parity and 30 raster combinations PASS");

}
main().catch(error=>{console.error(error);process.exitCode=1});
