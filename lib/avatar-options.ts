/** Named avatar palette. All foreground/background pairs have >=4.5:1
 * contrast in both themes; CSS tokens are verified against these RGB values. */
export const avatarBackgrounds={
 blue:[207,221,255],violet:[233,221,255],teal:[193,234,223],gold:[244,226,183],slate:[225,230,239],
 rose:[255,218,229],peach:[255,222,204],cream:[255,244,218],cyan:[200,237,248],
} as const;
export const avatarForegrounds={
 navy:[23,54,89],plum:[72,37,86],forest:[21,71,61],umber:[85,54,29],charcoal:[43,51,66],black:[25,26,29],
} as const;
export const avatarIcons=["user","book","scroll","leaf","star","flame","sparkles","feather","shield","letter"] as const;
export type AvatarStyle={background:keyof typeof avatarBackgrounds;foreground:keyof typeof avatarForegrounds;icon:typeof avatarIcons[number];letter:string|null};
export const defaultAvatar:AvatarStyle={background:"blue",foreground:"navy",icon:"user",letter:null};
const has=(o:object,v:unknown):v is string=>typeof v==="string"&&Object.hasOwn(o,v);
function luminance(rgb:readonly number[]){const channels=rgb.map(c=>{const n=c/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];}
export function avatarContrast(background:AvatarStyle["background"],foreground:AvatarStyle["foreground"]){
 const a=luminance(avatarBackgrounds[background]),b=luminance(avatarForegrounds[foreground]);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
export function parseAvatarStyle(raw:unknown):AvatarStyle|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(Object.keys(r).length!==4||!has(avatarBackgrounds,r.background)||!has(avatarForegrounds,r.foreground)||typeof r.icon!=="string"||!(avatarIcons as readonly string[]).includes(r.icon))return null;
 const background=r.background as AvatarStyle["background"],foreground=r.foreground as AvatarStyle["foreground"],icon=r.icon as AvatarStyle["icon"];
 if(avatarContrast(background,foreground)<4.5)return null;
 const letter=typeof r.letter==="string"?r.letter.trim().normalize("NFC"):null;
 if(icon==="letter"){if(!letter||!/^\p{L}$/u.test(letter))return null;}
 else if(r.letter!==null)return null;
 return {background,foreground,icon,letter:icon==="letter"?letter:null};
}
