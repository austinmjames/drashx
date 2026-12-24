import { parseProjectIconConfig } from "@/app/components/project-icon/catalog";
import type { ProjectIconConfig } from "@/app/components/project-icon/types";
export const badgeShapes = ["folder", "book", "paper", "shield", "circle", "square", "diamond", "hexagon", "triangle", "pentagon", "scroll", "arch", "tag"] as const;
export const badgeFills = ["none", "blue", "violet", "teal", "gold", "slate", "white", "black", "peach", "rose", "mint", "sky", "lavender", "butter", "coral", "sand", "pink", "red", "orange", "green", "cyan", "purple", "neon-yellow", "neon-green", "neon-pink", "neon-cyan"] as const;
export const badgeSymbols = ["none", "leaf", "flame", "scales", "star", "sparkle", "letter", "book", "scroll", "pen", "cross", "menorah", "heart", "sun", "moon", "globe", "anchor"] as const;
export const badgeInks = ["navy", "plum", "forest", "umber", "charcoal", "black", "white", "red", "blue", "teal", "purple", "orange", "pink", "cyan", "green", "slate", "gray", "pastel-pink", "pastel-blue", "pastel-mint", "pastel-yellow", "neon-pink", "neon-green", "neon-yellow", "neon-cyan"] as const;
export type ProjectBadgeStyle = {
  shape: typeof badgeShapes[number]; fill: typeof badgeFills[number]; symbol: typeof badgeSymbols[number]; ink: typeof badgeInks[number]; letter: string | null; icon_config?: ProjectIconConfig;
};
export const badgeDraftDefault: ProjectBadgeStyle = { shape: "folder", fill: "blue", symbol: "none", ink: "navy", letter: null };
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const forbidden=/[\p{Cc}\p{Cs}\p{Z}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/u;
export function parseBadgeGlyph(raw:unknown):string|null {
 if(typeof raw!=="string")return null;
 const glyph=raw.trim().normalize("NFC");
 if(!glyph||[...glyph].length>16||forbidden.test(glyph)||!/[\p{L}\p{N}\p{S}\p{P}]/u.test(glyph))return null;
 if([...graphemes.segment(glyph)].length!==1)return null;
 return glyph;
}
export function automaticProjectBadge(name:string):ProjectBadgeStyle{
 for(const {segment} of graphemes.segment(name.trim())){
   if(!/[\p{L}\p{N}]/u.test(segment))continue;
   const initial=parseBadgeGlyph(segment.toLocaleUpperCase())??parseBadgeGlyph(segment);
   if(initial)return {...badgeDraftDefault,symbol:"letter",letter:initial};
 }
 return {...badgeDraftDefault};
}
export function badgeOptionLabel(value:string){return value==="letter"?"Custom":value.split("-").map(word=>word[0].toUpperCase()+word.slice(1)).join(" ");}
function contains<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}
export function parseProjectBadge({ shape, fill, symbol, ink, letter, icon_config }: Record<string, unknown>): ProjectBadgeStyle | null {
  if (!contains(badgeShapes, shape) || !contains(badgeFills, fill) || !contains(badgeSymbols, symbol) || !contains(badgeInks, ink)) return null;
  const glyph=symbol==="letter"?parseBadgeGlyph(letter):null;
  if(symbol==="letter"&&!glyph)return null;
  const recipe=icon_config==null?null:parseProjectIconConfig(icon_config);
  return {shape,fill,symbol,ink,letter:glyph,...(recipe?{icon_config:recipe}:{})};
}
