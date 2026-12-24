import { defaultAvatar, parseAvatarStyle, type AvatarStyle } from "./avatar-options";
import { parseCustomAvatar, type CustomAvatarRecipe } from "./custom-avatar";

export type AvatarSelection=AvatarStyle|CustomAvatarRecipe;
export function parseAvatarSelection(value:unknown):AvatarSelection|null{return parseAvatarStyle(value)??parseCustomAvatar(value);}
export function isCustomAvatar(style:AvatarSelection|null|undefined):style is CustomAvatarRecipe{return Boolean(style&&"kind" in style&&style.kind==="custom");}


/** The owner's visible avatar is the same validated selection in every shell.
 * Retired legacy privacy flags stay conservative until the owner explicitly
 * saves a public avatar; never accidentally display an old hidden recipe. */
export function ownerAvatarSelection(row: {avatar_style?:unknown;show_avatar_public?:unknown;show_avatar_project?:unknown}|null|undefined):AvatarSelection{
 return row?.show_avatar_public===true&&row.show_avatar_project===true?parseAvatarSelection(row.avatar_style)??defaultAvatar:defaultAvatar;
}
