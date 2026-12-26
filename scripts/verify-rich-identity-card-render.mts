import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import sharp from "sharp";
import {identityCardImage} from "../app/share/identity-card-image";
import {startingAvatar} from "../lib/avatar";
const original=globalThis.fetch;let remote=false;
globalThis.fetch=async(input,options)=>{if(String(input).startsWith("data:"))return original(input,options);remote=true;throw new Error("Unexpected external asset request");};
try{
 const samples=[null,{kind:"project" as const,title:"מִקְרָא בְּרֵאשִׁית λόγος بسم",description:"Approved research",detail:"",path:"",badge:null},{kind:"project" as const,title:"W".repeat(200),description:"Long public description",detail:"",path:"",badge:null},{kind:"profile" as const,title:"בְּרֵאשִׁית Researcher 🔍",description:"Approved bio",detail:"@fixture-person",path:"",avatar:startingAvatar}];
 for(const share of samples){const img=await identityCardImage(share),bytes=Buffer.from(await img.arrayBuffer()),meta=await sharp(bytes).metadata();assert.equal(meta.width,1200);assert.equal(meta.height,630);if(!share)assert.deepEqual(bytes,await readFile("public/share/home-v5.png"));}
 assert(!remote,"renderer must not load remote font or avatar assets");
 console.log("Four common social-card variants, mixed RTL, long titles, emoji fallback, local avatar and byte-identical home PNG rendered offline.");
}finally{globalThis.fetch=original;}
