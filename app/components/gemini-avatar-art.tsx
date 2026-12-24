import {useId} from "react";
import {avatarAccessorySlots,avatarMouthExpression,avatarNeckwearAllowed,hasAvatarDetails,hasAvatarStudio,hasAvatarRedesign,lipFullness,parseCustomAvatar,sanitizeCustomAvatar,showAvatarFacialHair,showAvatarLipstick,blankCustomAvatar,type CustomAvatarKey,type CustomAvatarRecipe} from "@/lib/custom-avatar";
import {sanitizeAvatarConfig} from "./gemini-avatar/catalog";
import {renderAvatarSvgString,renderOptionThumbnailSvg} from "./gemini-avatar/AvatarSvg";
import type {AvatarConfig} from "./gemini-avatar/types";

/** Keep the existing exact server-side native recipe boundary. The supplied
 * Gemini artwork is a rendering projection, never an alternate save format. */
export function geminiAvatarConfig(recipe:CustomAvatarRecipe):AvatarConfig{
 const r=sanitizeCustomAvatar(parseCustomAvatar(recipe)??blankCustomAvatar),slots=avatarAccessorySlots(r);
 const necklace=r.necklace,earrings=r.earrings;
 const extras=[
  ({stud:"earrings",hoop:"earring-hoop",drop:"earring-drop","gauge-medium":"gauge-medium","gauge-large":"gauge-large"} as Record<string,string>)[earrings],
  ({chain:"necklace-chain",pendant:"necklace",cross:"necklace-cross","star-of-david":"necklace-star-of-david","crescent-moon":"necklace-crescent-moon"} as Record<string,string>)[necklace],
  slots.audio,avatarNeckwearAllowed(r,slots.neckwear)?slots.neckwear:"none",slots.badge,slots.hairAccessory,
  ...(hasAvatarRedesign(r)?[r.playful,r.garment,r.halo,r.wings]:[]),
 ].filter((value):value is string=>!!value&&value!=="none");
 const expression=avatarMouthExpression(r);
 return sanitizeAvatarConfig({...r,extras,lipFullness:lipFullness(r.mouth),lipstick:showAvatarLipstick(r)?"lipstick":"none",
  facialHair:showAvatarFacialHair(r)?r.facialHair:"none",peyot:showAvatarFacialHair(r)&&hasAvatarDetails(r)?r.peyot:"none",
  expression:({"happy":"open-smile",thoughtful:"smirk",calm:"smile"} as Record<string,string>)[expression]??expression,
  outfit:r.shirt==="suit-tie"?"suit-buttoned":r.shirt,
  outfitSecondaryColor:hasAvatarStudio(r)?r.shirtSecondaryColor:"white",
  ...(hasAvatarRedesign(r)?{mustache:r.mustache,beard:r.facialHair,headwearSecondaryColor:r.headwearSecondaryColor,eyeSpacing:r.eyeSpacing,earSize:r.earSize,earShape:r.earShape}:{}),
  presentation:r.presentation,
 });
}

export function GeminiAvatarArt({recipe,className="size-16"}:{recipe:CustomAvatarRecipe;className?:string}){
 const id=useId(),r=sanitizeCustomAvatar(parseCustomAvatar(recipe)??blankCustomAvatar);
 const svg=renderAvatarSvgString(geminiAvatarConfig(r),{idPrefix:"dx-av-"+id,size:"100%",title:"Avatar"});
 return <span aria-hidden="true" data-avatar-kind="custom" data-avatar-renderer="gemini" data-avatar-background={r.background} data-avatar-foreground="navy"
  data-presentation={r.presentation} data-age-appearance={r.ageAppearance} data-headwear={r.headwear} data-hair-style={r.hair} data-facial-hair={r.facialHair} data-shirt-style={r.shirt} data-face-shape={r.version===2?r.faceShape:undefined} data-expression={r.version===2?r.expression:undefined} data-skin={r.skin} data-hair-color={r.hairColor} data-facial-color={r.facialHairColor} data-eye-color={r.eyeColor}
  data-lipstick-color={hasAvatarDetails(r)?r.lipstickColor:undefined} data-shirt-color={r.shirtColor} data-shirt-secondary-color={hasAvatarStudio(r)?r.shirtSecondaryColor:undefined} data-headwear-color={r.headwearColor} data-jewelry-color={r.jewelryColor}
  className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full [&>svg]:size-full ${className}`}
  dangerouslySetInnerHTML={{__html:svg}}/>;
}

function optionFor(field:CustomAvatarKey,value:string,c:AvatarConfig):[string,string]{
 const scalar:Partial<Record<CustomAvatarKey,keyof AvatarConfig>>={background:"background",faceShape:"faceShape",ageAppearance:"ageAppearance",skin:"skinTone",hair:"hairstyle",hairColor:"hairColor",facialHairColor:"facialHairColor",peyot:"peyot",eyes:"eyes",eyeColor:"eyeColor",eyebrowThickness:"eyebrowThickness",eyebrowShape:"eyebrows",nose:"nose",expression:"mouth",mouth:"lipFullness",lipstickColor:"lipstickColor",freckles:"freckles",mole:"mole",glasses:"eyewear",headwear:"headwear",headwearColor:"headwearColor",headwearSecondaryColor:"headwearSecondaryColor",eyeSpacing:"eyeSpacing",earSize:"earSize",earShape:"earShape",mustache:"mustache",shirt:"outfit",shirtColor:"outfitColor",shirtSecondaryColor:"outfitSecondaryColor",jewelryColor:"jewelryColor"};
 if(field==="facialHair"){
  return [c.eyeSpacing?"beard":"facialHair",value];
 }
 const key=scalar[field];
 if(key){
  if(field==="hairColor"&&value.startsWith("black-"))return ["hairTone",c.hairToneStyle??"solid"];
  const kind=field==="facialHairColor"?"hairColor":field==="shirtSecondaryColor"?"outfitColor":field==="headwearSecondaryColor"?"headwearColor":key;
  return [kind,String(c[key]??"none")];
 }
 const aliases:Record<string,string>={stud:"earrings",hoop:"earring-hoop",drop:"earring-drop",chain:"necklace-chain",pendant:"necklace",cross:"necklace-cross","star-of-david":"necklace-star-of-david","crescent-moon":"necklace-crescent-moon"};
 return ["extra",aliases[value]??value];
}
export function GeminiAvatarOptionArt({recipe,field,value,className="size-14"}:{recipe:CustomAvatarRecipe;field:CustomAvatarKey;value:string;className?:string}){
 const id=useId(),config=geminiAvatarConfig(recipe),[kind,selected]=optionFor(field,value,config);
 const svg=renderOptionThumbnailSvg(kind,selected,config,"dx-opt-"+id);
 return <span aria-hidden="true" data-avatar-option-art={field} className={`inline-grid shrink-0 place-items-center overflow-hidden [&>svg]:max-h-full [&>svg]:max-w-full ${className}`} dangerouslySetInnerHTML={{__html:svg}}/>;
}
