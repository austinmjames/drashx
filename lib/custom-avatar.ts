import { avatarBackgrounds } from "./avatar-options";

/** Versioned illustrated styling recipe; these are not biographical fields. */
export const customAvatarOptions={
 presentation:["neutral","masculine","feminine"],
 ageAppearance:["youth","adult","middle-aged","senior"],
 skin:["porcelain","fair","warm-light","medium","olive","tan","warm-brown","deep","rich-deep"],
 shirt:["t-shirt","button-up","polo","sweater","jacket"],
 shirtColor:["navy","charcoal","olive","burgundy","cream","ochre","teal","lavender","rust","white"],
 eyes:["almond","round","narrow","happy","wide"],
 eyeColor:["brown","hazel","green","blue","gray","black"],
 nose:["small","rounded","straight","broad","long"],
 mouth:["neutral","smile","soft-smile","full","thin"],
 hair:["bald","short","wavy","curly","sidelocks","long","bun","braids"],
 hairColor:["black","espresso","brown","chestnut","auburn","blond","silver","white"],
 facialHair:["none","mustache","short-beard","full-beard","stubble","goatee"],
 facialHairColor:["black","espresso","brown","chestnut","auburn","blond","silver","white"],
 glasses:["none","round-wire","rectangular","horn-rimmed","sunglasses"],
 earrings:["none","stud","hoop","drop"],
 necklace:["none","chain","pendant"],
 jewelryColor:["gold","silver"],
 accessory:["none","bow-tie","scarf","hearing-aid","hair-clip"],
 headwear:["none","kippah","shtreimel","papal-mitre","burqa","niqab","turban","headscarf","cap","beanie","fedora"],
 headwearColor:["black","brown","navy","cream","burgundy","gray","white","olive","gold","blue"],
 background:Object.keys(avatarBackgrounds) as (keyof typeof avatarBackgrounds)[],
} as const;
export type CustomAvatarKey=keyof typeof customAvatarOptions;
export type CustomAvatarRecipe={kind:"custom";version:1}&{[K in CustomAvatarKey]:(typeof customAvatarOptions)[K][number]};
export const defaultCustomAvatar:CustomAvatarRecipe={
 kind:"custom",version:1,presentation:"neutral",ageAppearance:"adult",skin:"medium",shirt:"button-up",shirtColor:"navy",
 eyes:"almond",eyeColor:"brown",nose:"straight",mouth:"soft-smile",hair:"short",hairColor:"brown",facialHair:"none",
 facialHairColor:"brown",glasses:"none",earrings:"none",necklace:"none",jewelryColor:"gold",accessory:"none",headwear:"none",headwearColor:"navy",background:"blue",
};
export function parseCustomAvatar(raw:unknown):CustomAvatarRecipe|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,keys=Object.keys(customAvatarOptions) as CustomAvatarKey[];
 if(r.kind!=="custom"||r.version!==1||Object.keys(r).length!==keys.length+2)return null;
 for(const key of keys)if(typeof r[key]!=="string"||!(customAvatarOptions[key] as readonly string[]).includes(r[key] as string))return null;
 return {...r} as CustomAvatarRecipe;
}
export function randomCustomAvatar(previous:CustomAvatarRecipe,random=()=>Math.random()):CustomAvatarRecipe{
 const next={...previous};
 // Keep deliberate religious/cultural headwear choices rather than randomly
 // assigning an unfamiliar style. Gender/presentation never gates options.
 for(const key of Object.keys(customAvatarOptions) as CustomAvatarKey[]){
  if(key==="headwear"||key==="headwearColor")continue;
  const values=customAvatarOptions[key] as readonly string[];
  (next as Record<string,unknown>)[key]=values[Math.max(0,Math.min(values.length-1,Math.floor(random()*values.length)))];
 }
 return next;
}
const labels:Record<string,string>={
 neutral:"Neutral / nonbinary",masculine:"Male presentation",feminine:"Female presentation","middle-aged":"Middle-aged",
 "warm-light":"Warm light","warm-brown":"Warm brown","rich-deep":"Rich deep","t-shirt":"T-shirt","button-up":"Button-up",
 "soft-smile":"Soft smile","short-beard":"Short beard","full-beard":"Full beard","round-wire":"Round wire",
 "horn-rimmed":"Horn-rimmed","bow-tie":"Bow tie","hearing-aid":"Hearing aid","hair-clip":"Hair clip",
 shtreimel:"Shtreimel (streimel)","papal-mitre":"Papal mitre (Pope hat)",burqa:"Burqa (burkah)",niqab:"Niqab",
};
export function customAvatarLabel(value:string){return labels[value]??value.charAt(0).toUpperCase()+value.slice(1).replaceAll("-"," ");}
