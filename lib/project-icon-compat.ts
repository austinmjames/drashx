import { DEFAULT_PROJECT_ICON_CONFIG, PROJECT_ICON_INKS, parseProjectIconConfig } from "@/app/components/project-icon/catalog";
import type { ProjectIconConfig, ProjectIconFrameId, ProjectIconEmblemId } from "@/app/components/project-icon/types";
import { badgeShapes, badgeFills, badgeSymbols, badgeInks, parseBadgeGlyph, type ProjectBadgeStyle } from "./project-badge";

const shapes: Record<ProjectBadgeStyle["shape"], ProjectIconFrameId>={folder:"folder",book:"book-spine",paper:"paper",shield:"shield",circle:"medallion",square:"soft-square",diamond:"diamond",hexagon:"hexagon",triangle:"triangle",pentagon:"pentagon",scroll:"scroll",arch:"arch",tag:"tag"};
const symbols:Record<ProjectBadgeStyle["symbol"],ProjectIconEmblemId>={none:"none",leaf:"leaf",flame:"flame",scales:"scales",star:"compass-star",sparkle:"sparkle",letter:"monogram",book:"scripture-book",scroll:"open-scroll",pen:"quill-nib",cross:"cross",menorah:"menorah-light",heart:"heart",sun:"sun",moon:"moon",globe:"globe",anchor:"anchor"};
export function iconConfigFromBadge(badge:ProjectBadgeStyle):ProjectIconConfig {
  return badge.icon_config ?? {...DEFAULT_PROJECT_ICON_CONFIG,frame:shapes[badge.shape],palette:`fill-${badge.fill}`, texture:"none",emblem:symbols[badge.symbol], accent:"none",overlayMode:badge.symbol==="letter"?"monogram":"emblem",monogramText:badge.letter??"",badgeText:"",font:"modern-sans",fontWeight:600,tracking:"normal",emblemScale:1,customForeground:PROJECT_ICON_INKS.find(i=>i.id===badge.ink)?.hex};
}
/** Compatibility fallback for old builds. Keep known scalar badge fields and never write arbitrary metadata. */
export function legacyBadgeForIcon(raw:unknown,previous:ProjectBadgeStyle):ProjectBadgeStyle|null {
  const icon_config=parseProjectIconConfig(raw); if(!icon_config)return null;
  const shape=(badgeShapes.find(s=>shapes[s]===icon_config.frame)??(icon_config.frame==="squircle"?"square":icon_config.frame==="open-folio"?"book":previous.shape));
  const fill=badgeFills.find(f=>`fill-${f}`===icon_config.palette)??previous.fill;
  const ink=badgeInks.find(i=>PROJECT_ICON_INKS.find(x=>x.id===i)?.hex.toLowerCase()===icon_config.customForeground?.toLowerCase())??previous.ink;
  const isText=icon_config.overlayMode==="monogram"||icon_config.emblem==="monogram";
  const letter=isText?parseBadgeGlyph(icon_config.monogramText):null;
  const symbol=isText?(letter?"letter":"none"):badgeSymbols.find(s=>symbols[s]===icon_config.emblem)??"none";
  return {shape,fill,ink,symbol,letter,icon_config};
}
