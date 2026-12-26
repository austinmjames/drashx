// Run locally after editing head artwork: node --import tsx scripts/verify-avatar-head-raster.mjs
// A geometric fit is not enough: rasterize each selected head so a clipped
// hat, beard, hair strand or leftover outfit cannot hide at 36px.
import assert from "node:assert/strict";
import sharp from "sharp";
import { avatarOptions, avatarFields, startingAvatar } from "../lib/avatar.ts";
import { avatarNavigationSvg } from "../lib/avatar-svg.ts";
const quiet={hatColor:{hat:"cap"},hatSecond:{hat:"cap"},hairColor:{hair:"long"},beardColor:{beard:"gruff"},glassesColor:{glasses:"round"},glassesSecond:{glasses:"round"}};
const cases=[];
for(const face of avatarOptions.face)for(const field of avatarFields)for(const value of avatarOptions[field])cases.push({name:`${face}/${field}/${value}`,avatar:{...startingAvatar,face,...quiet[field],[field]:value}});
const allChoices=cases.length;
// Tall and wide simultaneous components, including both cross-rig fits, the
// legacy wing recipes, and loose/covered long hair and face accessories.
for(const face of avatarOptions.face)for(const hat of avatarOptions.hat)cases.push({name:`${face}/combination/${hat}`,avatar:{...startingAvatar,face,skin:"deep",hair:"long-waves",hairColor:"silver",sidelocks:"long",beard:"long",beardColor:"white",mustache:"handlebar",ears:"headphones",glasses:"round",hat,hatColor:"plum",extra:"cigar",outfit:"tallit",necklace:"gold-cross"}});
for(const face of avatarOptions.face)for(const extra of ["angel-wings","demon-wings","glow","monocle","rose","party-horn"])cases.push({name:`${face}/combination/${extra}`,avatar:{...startingAvatar,face,hair:"messy-long",hat:"tiara",beard:"bushy",ears:"drops",extra,outfit:"suit"}});
const render = async ({name,avatar})=>{
 const svg=avatarNavigationSvg(avatar), raster=await sharp(Buffer.from(svg)).resize(144,144).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height,channels}=raster.info;assert.equal(width,144);assert.equal(height,144);assert.equal(channels,4);
 let minX=width,minY=height,maxX=-1,maxY=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(raster.data[(y*width+x)*4+3]>2){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 assert(minX>=1&&minY>=1&&maxX<=width-2&&maxY<=height-2,`${name}: clipped silhouette [${minX},${minY},${maxX},${maxY}]`);
 assert(Math.max(maxX-minX,maxY-minY)>=width*.8,`${name}: tiny or blank silhouette`);
};
for(let i=0;i<cases.length;i+=12)await Promise.all(cases.slice(i,i+12).map(render));
console.log(`${allChoices} individual drawings and ${cases.length-allChoices} extreme combinations: complete fitted transparent head silhouettes, no edge clipping or blank avatar PASS`);
