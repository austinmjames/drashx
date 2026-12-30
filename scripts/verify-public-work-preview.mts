import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import sharp from "sharp";
import {publicWorkPreviewImage,publicWorkCardHeaders} from "../app/share/public-work-card";
const original=globalThis.fetch;
let remote=false;
globalThis.fetch=async(input,options)=>{if(String(input).startsWith("data:"))return original(input,options);remote=true;throw new Error("Unexpected external asset request");};
try{
 const samples=[
  ["commentary","","Genesis 1:1","The opening verse looks back to the beginning, and invites readers to explore a richer context."],
  ["article","A new study of Scripture","Project article","A comparison of themes from Job and Jonah."],
  ["commentary","בְּרֵאשִׁית — Ἐν ἀρχῇ","Genesis 1:1","בְּרֵאשִׁית — Ἐν ἀρχῇ. A note on the opening verse."],
  ["commentary","بِسْمِ اللَّهِ — Hebrew בְּרֵאשִׁית","الفاتحة 1:1","بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ. Polytonic Greek: Ἐν ἀρχῇ."],
  ["article","W".repeat(250),"Project article","W".repeat(150000)],
  ["commentary","𐤀𐤁𐤂 🔍 漢字","W".repeat(300),"Mixed unsupported glyphs: 𐤀𐤁𐤂 🔍 漢字; Hebrew נִקּוּד."],
 ] as const;
 for(const [index,[kind,title,reference,body]] of samples.entries()){
  const response=publicWorkPreviewImage(kind,title,reference,body);
  assert.equal(response.status,200);
  for(const [key,value] of Object.entries(publicWorkCardHeaders))assert.equal(response.headers.get(key),value);
  const bytes=Buffer.from(await response.arrayBuffer());
  const m=await sharp(bytes).metadata();
  assert.equal(m.format,"png");assert.equal(m.width,1200);assert.equal(m.height,630);
  // A dark footer and nonempty middle remain visible, even at longest bounds.
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const ink=(y0:number,y1:number,x0:number,x1:number)=>{let count=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const p=(y*info.width+x)*info.channels;if(data[p]<130&&data[p+1]<130&&data[p+2]<130)count++;}return count;};
  assert(ink(164,520,60,1140)>500,"nonempty central artwork");
  assert(ink(530,600,800,1140)>200,"footer label remains visible");
  assert.equal(ink(150,520,0,40),0,"no left clipped glyphs");
  assert.equal(ink(150,520,1160,1200),0,"no right clipped glyphs");
  if(process.env.DRASHX_WORK_PREVIEW_DIR)await sharp(bytes).resize(600,315).png().toFile(process.env.DRASHX_WORK_PREVIEW_DIR+"/"+index+".png");
 }
 assert(!remote,"renderer must not request any external fonts or glyph assets");
 for(const route of ["published-works","shared-works"]) {
  const source=await readFile(`app/${route}/[publicId]/card.png/route.tsx`,"utf8");
  assert.match(source,/if\(!work\)return new Response\(null,\{status:404,headers:publicWorkCardHeaders\}\)/);
 }
 console.log("Six public/share-link card variants: local-only fonts; Unicode, long strings, footer visibility, no-store and 404 headers PASS");
}finally{globalThis.fetch=original;}
