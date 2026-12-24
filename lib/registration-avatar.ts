import {hasAvatarSlots,hasAvatarStudio,parseCustomAvatar,sanitizeCustomAvatar,type CustomAvatarRecipe} from "./custom-avatar";

/** Only complete current builder recipes from the signup form. No client identity ID. */
export function registrationCustomAvatar(raw:unknown):CustomAvatarRecipe|null{
 if(typeof raw!=="string"||!raw||raw.length>4096)return null;
 try{
  const recipe=parseCustomAvatar(JSON.parse(raw));
  return recipe&&hasAvatarSlots(recipe)&&!hasAvatarStudio(recipe)?sanitizeCustomAvatar(recipe):null;
 }catch{return null;}
}
