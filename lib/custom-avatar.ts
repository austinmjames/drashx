import { avatarBackgrounds } from "./avatar-options";

/** Versioned illustrated styling recipe; these are not biographical fields. */
export const legacyAvatarOptions={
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
export const priorExpandedAvatarOptions={
 ...legacyAvatarOptions,
 shirt:[...legacyAvatarOptions.shirt,"hoodie","suit-open","suit-tie","tallit","kittel","pastor-robe","clerical-shirt","cassock","missionary-shirt","thobe","abaya","burqa"],
 headwear:[...legacyAvatarOptions.headwear,"kufi","hijab","tichel","biretta","nun-veil","zucchetto"],
 hair:[...legacyAvatarOptions.hair,"buzz-cut","bob","ponytail","afro","locs"],
 facialHair:[...legacyAvatarOptions.facialHair,"long-beard","handlebar"],
 accessory:[...legacyAvatarOptions.accessory,"headphones","necktie","name-badge"],
 faceShape:["automatic","oval","round","square","heart","long"],
 expression:["automatic","calm","happy","thoughtful","serious","surprised"],
} as const;
export const customAvatarOptions={
 ...priorExpandedAvatarOptions,
 headwear:[...priorExpandedAvatarOptions.headwear,"kippah-large"],
 background:[...priorExpandedAvatarOptions.background,"plain-white","plain-gray","plain-sand","pastel-mint","pastel-lilac","pastel-pink","pastel-sky","pastel-lemon","gradient-dawn","gradient-ocean","gradient-lavender","gradient-sunset","gradient-forest","gradient-slate","gradient-rainbow"],
 eyes:[...priorExpandedAvatarOptions.eyes,"upturned","downturned","hooded","monolid","deep-set"],
 hair:[...priorExpandedAvatarOptions.hair,"side-part","crew-cut","undercut","slicked-back","shoulder-length","pixie"],
 hairColor:[...priorExpandedAvatarOptions.hairColor,"salt-pepper","white-gray","red"],
 facialHair:[...priorExpandedAvatarOptions.facialHair,"connected-beard","sideburns","horseshoe","pencil-mustache","chevron-mustache"],
 facialHairColor:[...priorExpandedAvatarOptions.facialHairColor,"salt-pepper","white-gray","red"],
 necklace:[...priorExpandedAvatarOptions.necklace,"cross","star-of-david","crescent-moon"],
 peyot:["none","short","medium","long"],
 lipstick:["none","lipstick"],lipstickColor:["rose","red","berry","plum","coral","nude"],
 freckles:["none","light","many"],mole:["none","left-cheek","right-cheek","near-lip"],
 eyebrowThickness:["natural","thin","medium","thick"],eyebrowShape:["natural","straight","arched","rounded","angled"],
} as const;
export type CustomAvatarKey=keyof typeof customAvatarOptions;
type LegacyAvatarKey=keyof typeof legacyAvatarOptions;
type LegacyRecipe={kind:"custom";version:1}&{[K in LegacyAvatarKey]:(typeof legacyAvatarOptions)[K][number]};
type PriorExpandedRecipe={kind:"custom";version:2}&{[K in keyof typeof priorExpandedAvatarOptions]:(typeof priorExpandedAvatarOptions)[K][number]};
type ExpandedRecipe={kind:"custom";version:2}&{[K in CustomAvatarKey]:(typeof customAvatarOptions)[K][number]};
export type CustomAvatarRecipe=LegacyRecipe|PriorExpandedRecipe|ExpandedRecipe;
export function hasAvatarDetails(r:CustomAvatarRecipe):r is ExpandedRecipe{return r.version===2&&"peyot" in r;}
export function showAvatarFacialHair(r:CustomAvatarRecipe){return !hasAvatarDetails(r)||r.presentation!=="feminine";}
export function showAvatarLipstick(r:CustomAvatarRecipe){return hasAvatarDetails(r)&&r.presentation!=="masculine"&&r.lipstick==="lipstick";}
export const defaultCustomAvatar:LegacyRecipe={
 kind:"custom",version:1,presentation:"neutral",ageAppearance:"adult",skin:"medium",shirt:"button-up",shirtColor:"navy",
 eyes:"almond",eyeColor:"brown",nose:"straight",mouth:"soft-smile",hair:"short",hairColor:"brown",facialHair:"none",
 facialHairColor:"brown",glasses:"none",earrings:"none",necklace:"none",jewelryColor:"gold",accessory:"none",headwear:"none",headwearColor:"navy",background:"blue",
};
const defaultDetails={peyot:"none",lipstick:"none",lipstickColor:"rose",freckles:"none",mole:"none",eyebrowThickness:"natural",eyebrowShape:"natural"} as const;
export const defaultExpandedAvatar:ExpandedRecipe={...defaultCustomAvatar,version:2,faceShape:"automatic",expression:"automatic",...defaultDetails};
export function expandedAvatar(recipe:CustomAvatarRecipe):ExpandedRecipe{return hasAvatarDetails(recipe)?recipe:recipe.version===2?{...recipe,...defaultDetails}:{...recipe,version:2,faceShape:"automatic",expression:"automatic",...defaultDetails};}
const femaleHeadwear=new Set(["burqa","niqab","hijab","tichel","nun-veil"]);
const maleHeadwear=new Set(["shtreimel","papal-mitre","kufi","biretta","zucchetto"]);
const femaleShirts=new Set(["abaya","burqa"]);
const maleShirts=new Set(["kittel","missionary-shirt","thobe","cassock"]);
/** Appearance preferences only; explicitly selected gender never inferred from identity/religion. */
export function avatarOptionAllowed(field:CustomAvatarKey,value:string,presentation:CustomAvatarRecipe["presentation"]){
 if(presentation==="neutral")return true;
 if(field==="headwear")return !(presentation==="masculine"?femaleHeadwear:maleHeadwear).has(value);
 if(field==="shirt")return !(presentation==="masculine"?femaleShirts:maleShirts).has(value);
 if(field==="hair"&&presentation==="feminine"&&value==="sidelocks")return false;
 return true;
}
/** Read old enum values losslessly; normalize only rendered appearance/draft and explicit Apply. */
export function sanitizeCustomAvatar<T extends CustomAvatarRecipe>(r:T):T{
 return {...r,headwear:avatarOptionAllowed("headwear",r.headwear,r.presentation)?r.headwear:"none",shirt:avatarOptionAllowed("shirt",r.shirt,r.presentation)?r.shirt:"button-up",hair:avatarOptionAllowed("hair",r.hair,r.presentation)?r.hair:"short"};
}
export function lipFullness(value:CustomAvatarRecipe["mouth"]):"neutral"|"full"|"thin"{return value==="full"||value==="thin"?value:"neutral";}
export function avatarMouthExpression(r:CustomAvatarRecipe):"calm"|"happy"|"thoughtful"|"serious"|"surprised"{
 if(r.version===2&&r.expression!=="automatic")return r.expression;
 return r.mouth==="smile"?"happy":r.mouth==="neutral"?"serious":"calm";
}
export function withAvatarLipFullness<T extends CustomAvatarRecipe>(r:T,value:"neutral"|"full"|"thin"):T{
 if(r.version!==2)return {...r,mouth:value};
 return {...r,mouth:value,expression:r.expression==="automatic"?avatarMouthExpression(r):r.expression};
}
export function avatarOptionValue(r:CustomAvatarRecipe,key:CustomAvatarKey):string|undefined{return (r as unknown as Record<string,string>)[key];}
export function parseCustomAvatar(raw:unknown):CustomAvatarRecipe|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;if(r.kind!=="custom"||(r.version!==1&&r.version!==2))return null;
 const options=r.version===1?legacyAvatarOptions:Object.hasOwn(r,"peyot")?customAvatarOptions:priorExpandedAvatarOptions,keys=Object.keys(options) as (keyof typeof options)[];
 if(Object.keys(r).length!==keys.length+2)return null;
 for(const key of keys)if(typeof r[key]!=="string"||!(options[key] as readonly string[]).includes(r[key] as string))return null;
 return {...r} as CustomAvatarRecipe;
}
const everydayClothing=new Set(["t-shirt","button-up","polo","sweater","jacket","hoodie","suit-open","suit-tie"]);
export function randomCustomAvatar(previous:CustomAvatarRecipe,random=()=>Math.random()):CustomAvatarRecipe{
 const next={...previous},options=previous.version===1?legacyAvatarOptions:hasAvatarDetails(previous)?customAvatarOptions:priorExpandedAvatarOptions;
 // Preserve all deliberately selected cultural or religious styling. Never
 // assign it randomly, and never infer choices from profile metadata.
 for(const [key,choices] of Object.entries(options) as [CustomAvatarKey,readonly string[]][]){
  if(key==="presentation"||key==="headwear"||key==="headwearColor"||key==="necklace"||key==="peyot"||key==="lipstick"||key==="lipstickColor"||(key==="shirt"&&!everydayClothing.has(previous.shirt)))continue;
  const values=choices.filter(v=>(key!=="shirt"||everydayClothing.has(v))&&avatarOptionAllowed(key,v,previous.presentation)&&(key!=="mouth"||previous.version!==2||["neutral","full","thin"].includes(v)));
  (next as Record<string,unknown>)[key]=values[Math.max(0,Math.min(values.length-1,Math.floor(random()*values.length)))];
 }
 return sanitizeCustomAvatar(next);
}
const labels:Record<string,string>={
 neutral:"Neutral",masculine:"Male",feminine:"Female","middle-aged":"Middle-aged",
 "warm-light":"Warm light","warm-brown":"Warm brown","rich-deep":"Rich deep","t-shirt":"T-shirt","button-up":"Button-up",
 "soft-smile":"Soft smile","short-beard":"Short beard","full-beard":"Full beard","round-wire":"Round wire",
 "horn-rimmed":"Horn-rimmed","bow-tie":"Bow tie","hearing-aid":"Hearing aid","hair-clip":"Hair clip",
 kippah:"Kippah (small)","kippah-large":"Kippah (large)","gradient-rainbow":"Muted rainbow",shtreimel:"Shtreimel (streimel)","papal-mitre":"Papal mitre (Pope hat)",burqa:"Burqa (burkah)",niqab:"Niqab",
 "suit-open":"Suit, no tie","suit-tie":"Suit with tie",tallit:"Tallit (prayer shawl)",kittel:"Kittel", "pastor-robe":"Pastor / preacher robe","clerical-shirt":"Clerical shirt",cassock:"Priest cassock", "missionary-shirt":"Missionary white shirt & tie",thobe:"Thobe",abaya:"Abaya",hijab:"Hijab",tichel:"Tichel",kufi:"Kufi",biretta:"Biretta", "nun-veil":"Habit",zucchetto:"Zucchetto", "buzz-cut":"Buzz cut","long-beard":"Long beard", "name-badge":"Name badge", "automatic":"Use selected features", "salt-pepper":"Salt & pepper (black/gray)","white-gray":"White / gray","star-of-david":"Star of David","crescent-moon":"Crescent moon","connected-beard":"Connected full beard","pencil-mustache":"Pencil mustache","chevron-mustache":"Chevron mustache","horseshoe":"Horseshoe mustache","deep-set":"Deep-set","left-cheek":"Left cheek","right-cheek":"Right cheek","near-lip":"Near lip",
};
export function customAvatarLabel(value:string,field?:CustomAvatarKey){if(field==="presentation"&&value==="neutral")return "Unspecified";if(field==="mouth"&&value==="neutral")return "Natural";if(field==="faceShape"&&value==="automatic")return "Automatic";return labels[value]??value.charAt(0).toUpperCase()+value.slice(1).replaceAll("-"," ");}
