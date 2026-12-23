import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {CustomAvatarArt} from "../app/components/custom-avatar-art";
import {customAvatarOptions,customAvatarLabel,defaultExpandedAvatar} from "../lib/custom-avatar";
const css=readFileSync("app/globals.css","utf8").split("/* Shared named preset avatar palette. */")[1].split("/* Bundled, unmodified OFL")[0];
const row=()=>[
 {faceShape:"automatic",headwear:"none",label:"Standard"},
 {faceShape:"round",headwear:"none",label:"Round"},
 {faceShape:"long",headwear:"fedora",label:"Long + fedora"},
 {faceShape:"heart",headwear:"kippah-large",label:"Heart + kippah"},
 {faceShape:"oval",headwear:"hijab",label:"Oval + covering"},
] as const;
const html='<html><head><style>'+css+'body{font:14px system-ui,sans-serif;background:#f3f5f8;color:#222;margin:18px}.grid{display:grid;grid-template-columns:110px repeat(5,128px);gap:8px;align-items:center}.dx-profile-avatar{display:inline-flex;width:104px;height:104px;border-radius:50%;overflow:hidden;align-items:center;justify-content:center}.dx-profile-avatar svg{width:100%;height:100%}.cell{text-align:center}.label{font-weight:600}</style></head><body><h1>Avatar hairstyle geometry audit</h1><div class="grid"><div class="label">Style</div>'+row().map(v=>'<div class="cell label">'+v.label+'</div>').join("")+customAvatarOptions.hair.map(hair=>'<div class="label">'+customAvatarLabel(hair,"hair")+'</div>'+row().map(v=>'<div class="cell">'+renderToStaticMarkup(<CustomAvatarArt recipe={{...defaultExpandedAvatar,hair,faceShape:v.faceShape,headwear:v.headwear,hairColor:"espresso"}}/>)+'</div>').join("")).join("")+'</div></body></html>';
async function main(){
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]});
try{const p=await browser.newPage({viewport:{width:840,height:1000}});await p.setContent(html);await p.screenshot({path:process.env.DRASHX_HAIR_CONTACT_SHEET??"/tmp/drashx-avatar-hair-contact.png",fullPage:true});console.log("Rendered",customAvatarOptions.hair.length,"hairstyles across 5 face/hat combinations");}finally{await browser.close();}

}
void main().catch(error=>{console.error(error);process.exitCode=1;});
