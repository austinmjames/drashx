import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {CustomAvatarArt} from "../app/components/custom-avatar-art";
import {customAvatarLabel,defaultExpandedAvatar,slottedAvatar} from "../lib/custom-avatar";
const css=readFileSync("app/globals.css","utf8").split("/* Shared named preset avatar palette. */")[1].split("/* Bundled, unmodified OFL")[0];
const colors=["vibrant-red","pink","blue","green","black-red","black-pink","black-blue","black-green"] as const;
const styles=["mohawk","mullet","man-bun","locs","afro","short"] as const;
const html='<html><head><style>'+css+'body{font:14px system-ui,sans-serif;background:#f3f5f8;color:#222;margin:18px}.grid{display:grid;grid-template-columns:100px repeat(8,112px);gap:8px;align-items:center}.dx-profile-avatar{display:inline-flex;width:104px;height:104px;border-radius:50%;overflow:hidden;align-items:center;justify-content:center}.dx-profile-avatar svg{width:100%;height:100%}.cell{text-align:center}.label{font-weight:600}</style></head><body><h1>New hairstyles and vivid color sections</h1><div class="grid"><div class="label">Style</div>'+colors.map(v=>'<div class="cell label">'+customAvatarLabel(v,"hairColor")+'</div>').join("")+styles.map(hair=>'<div class="label">'+customAvatarLabel(hair,"hair")+'</div>'+colors.map(hairColor=>'<div class="cell">'+renderToStaticMarkup(<CustomAvatarArt recipe={{...slottedAvatar(defaultExpandedAvatar),hair,hairColor}}/>)+'</div>').join("")).join("")+'</div></body></html>';
async function main(){const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]});try{const p=await browser.newPage({viewport:{width:1120,height:1000}});await p.setContent(html);await p.screenshot({path:process.env.DRASHX_HAIR_COLOR_SHEET??"/tmp/drashx-avatar-vivid-contact.png",fullPage:true});console.log("Rendered 6 style × 8 vivid color artwork combinations");}finally{await browser.close();}}
void main().catch(error=>{console.error(error);process.exitCode=1;});
