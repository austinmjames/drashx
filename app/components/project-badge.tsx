import { Anchor, BookOpen, Cross, Flame, Globe2, Heart, Leaf, Moon, PenLine, Scale, ScrollText, Sparkles, Star, Sun, type LucideIcon } from "lucide-react";
import { ProjectIconSvg } from "./project-icon/ProjectIconSvg";
import { automaticProjectBadge, parseBadgeGlyph, type ProjectBadgeStyle } from "@/lib/project-badge";
export const projectBadgeShapePaths: Record<ProjectBadgeStyle["shape"], string> = {
  folder: "M2 7a2 2 0 0 1 2-2h7l3 3h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z",
  book: "M7 3h15a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z",
  paper: "M7 2h11l5 5v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z",
  shield: "M14 2 24 6v7c0 6-4 10-10 13C8 23 4 19 4 13V6z",
  circle: "M14 2a12 12 0 1 0 0 24 12 12 0 0 0 0-24z",
  square: "M5 3h18a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
  diamond: "M14 1.5 26.5 14 14 26.5 1.5 14z",
  hexagon: "M7 2.5h14L27 14l-6 11.5H7L1 14z",
  triangle: "M14 2 26 25H2z",
  pentagon: "M14 2 26 11l-5 14H7L2 11z",
  scroll: "M6 4h16a3 3 0 0 1 3 3v2h-4v13H7a4 4 0 0 1-4-4v-2h4V7a3 3 0 0 0-4-3z",
  arch: "M3 26V13a11 11 0 0 1 22 0v13z",
  tag: "M3 3h13l10 11-12 12L3 15z",
};
const marks:Record<Exclude<ProjectBadgeStyle["symbol"],"none"|"letter"|"menorah">,LucideIcon>={leaf:Leaf,flame:Flame,scales:Scale,star:Star,sparkle:Sparkles,book:BookOpen,scroll:ScrollText,pen:PenLine,cross:Cross,heart:Heart,sun:Sun,moon:Moon,globe:Globe2,anchor:Anchor};
function Menorah({className,strokeWidth,size,color}:{className?:string;strokeWidth:number;size?:number;color?:string}){return <svg viewBox="0 0 24 24" className={className} width={size} height={size} fill="none" stroke={color??"currentColor"} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v16M9 3v4a3 3 0 0 0 6 0V3M6 3v4a6 6 0 0 0 12 0V3M3 3v4a9 9 0 0 0 18 0V3M9 22h6m-3-3v3"/></svg>;}
export const projectBadgeSymbolIcons={...marks,menorah:Menorah,none:null,letter:null};
/** The visible project name supplies the accessible identity; its badge is decorative. */
export function ProjectBadge({ slug, name, badge, size = "normal" }: {
  slug: string; name?:string; badge?: ProjectBadgeStyle | null; size?: "normal" | "preview" | "header" | "switcher";
}) {
  const style=badge??automaticProjectBadge(name??slug);
  const Mark=projectBadgeSymbolIcons[style.symbol];
  if(style.icon_config)return <span aria-hidden="true" data-project-badge data-rich-project-badge className={`inline-grid shrink-0 place-items-center ${size==="preview"?"size-16":size==="header"?"size-10 sm:size-16":size==="switcher"?"size-9":"size-7"}`}><ProjectIconSvg size={64} className="size-full" config={style.icon_config}/></span>;
  return <span aria-hidden="true" data-project-badge data-badge-fill={style.fill} data-badge-ink={style.ink} data-automatic-badge={badge?undefined:"true"}
    className={`dx-project-badge relative inline-grid shrink-0 place-items-center ${size === "preview" ? "size-16" : size==="header"?"size-10 sm:size-16":size==="switcher"?"size-9":"size-7"}`}>
    <svg viewBox="0 0 28 28" className="absolute inset-0 size-full" fill="var(--badge-fill)" aria-hidden="true">
      <path d={projectBadgeShapePaths[style.shape]} stroke="var(--badge-fill-edge)" strokeWidth="1.1" strokeLinejoin="round" />
      {style.shape === "paper" && <path d="M18 2v5h5" fill="none" stroke="var(--badge-fill-edge)" strokeWidth=".75" />}
      {style.shape === "book" && <path d="M7.5 3v22" fill="none" stroke="var(--badge-fill-edge)" strokeWidth=".7" />}
    </svg>
    <span className={`relative inline-flex items-center justify-center font-semibold leading-none ${style.shape === "folder" || style.shape==="triangle" ? "translate-y-px" : ""} ${size === "preview" ? "size-7 text-xl" : size==="header"?"size-5 text-base sm:size-7 sm:text-xl":size==="switcher"?"size-4 text-sm":"size-3 text-[10px]"}`}>
      {style.symbol==="letter"?<bdi className="dx-badge-custom-glyph">{parseBadgeGlyph(style.letter)}</bdi>:Mark&&<><Mark className="absolute size-full text-[var(--badge-ink-edge)]" strokeWidth={3.2}/><Mark className="relative size-full" strokeWidth={1.65}/></>}
    </span>
  </span>;
}
