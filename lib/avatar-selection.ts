import { parseAvatarStyle, type AvatarStyle } from "./avatar-options";
import { parseCustomAvatar, type CustomAvatarRecipe } from "./custom-avatar";

export type AvatarSelection=AvatarStyle|CustomAvatarRecipe;
export function parseAvatarSelection(value:unknown):AvatarSelection|null{return parseAvatarStyle(value)??parseCustomAvatar(value);}
export function isCustomAvatar(style:AvatarSelection|null|undefined):style is CustomAvatarRecipe{return Boolean(style&&"kind" in style&&style.kind==="custom");}
