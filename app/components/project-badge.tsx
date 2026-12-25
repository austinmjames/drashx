import { createElement } from "react";
import { automaticProjectBadge, type ProjectBadgeStyle } from "@/lib/project-badge";
import { projectSymbols, type SymbolNode } from "@/lib/project-symbols";
import { hues } from "@/lib/site-palette";

/** Shapes in a 28 by 28 box, and where the middle of the free space is. */
const shapes: Record<ProjectBadgeStyle["shape"], [path: string, center?: number, detail?: string]> = {
  square: ["M8 2h12a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z"],
  circle: ["M14 1.5a12.5 12.5 0 1 0 0 25 12.5 12.5 0 0 0 0-25z"],
  folder: ["M2 7.5a3 3 0 0 1 3-3h5.5a3 3 0 0 1 2.3 1.1L14.3 7.5H23a3 3 0 0 1 3 3V21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z", 15.7],
  book: ["M8 2h13a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H8a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z", 14, "M7.5 2v24"],
  paper: ["M7.5 1.5H17L24 8.5V23.5a3 3 0 0 1-3 3H7.5a3 3 0 0 1-3-3V4.5a3 3 0 0 1 3-3z", 15.5, "M17 1.5V6.5a2 2 0 0 0 2 2h5"],
  shield: ["M14 1.5c3 2 6.5 3 10.5 3V13c0 6.5-4.5 11-10.5 13.5C8 24 3.5 19.5 3.5 13V4.5c4 0 7.5-1 10.5-3z", 13.3],
  hexagon: ["M12 2a4 4 0 0 1 4 0l7 4a4 4 0 0 1 2 3.5v9a4 4 0 0 1-2 3.5l-7 4a4 4 0 0 1-4 0l-7-4a4 4 0 0 1-2-3.5v-9A4 4 0 0 1 5 6z"],
  octagon: ["M10 2h8a3 3 0 0 1 2.1.9l5 5A3 3 0 0 1 26 10v8a3 3 0 0 1-.9 2.1l-5 5A3 3 0 0 1 18 26h-8a3 3 0 0 1-2.1-.9l-5-5A3 3 0 0 1 2 18v-8a3 3 0 0 1 .9-2.1l5-5A3 3 0 0 1 10 2z"],
  diamond: ["M11.9 1.9a3 3 0 0 1 4.2 0l10 10a3 3 0 0 1 0 4.2l-10 10a3 3 0 0 1-4.2 0l-10-10a3 3 0 0 1 0-4.2z"],
  pentagon: ["M12.2 2.2a3 3 0 0 1 3.6 0l9.4 7a3 3 0 0 1 1 3.3l-3.5 11a3 3 0 0 1-2.9 2.1H8.2a3 3 0 0 1-2.9-2.1l-3.5-11a3 3 0 0 1 1-3.3z", 14.8],
  arch: ["M14 1.5A10.5 10.5 0 0 1 24.5 12v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 24V12A10.5 10.5 0 0 1 14 1.5z", 14.5],
  flower: ["M14 1.5a5 5 0 0 1 4.7 3.2 5 5 0 0 1 4.6 4.6 5 5 0 0 1 0 9.4 5 5 0 0 1-4.6 4.6 5 5 0 0 1-9.4 0 5 5 0 0 1-4.6-4.6 5 5 0 0 1 0-9.4 5 5 0 0 1 4.6-4.6A5 5 0 0 1 14 1.5z"],
  leaf: ["M14 2h9a3 3 0 0 1 3 3v9a12 12 0 0 1-12 12H5a3 3 0 0 1-3-3v-9A12 12 0 0 1 14 2z"],
  ticket: ["M5 4h18a3 3 0 0 1 3 3v3.5a3.5 3.5 0 0 0 0 7V21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-3.5a3.5 3.5 0 0 0 0-7V7a3 3 0 0 1 3-3z"],
  bookmark: ["M7.5 1.5h13a3 3 0 0 1 3 3V25a1.5 1.5 0 0 1-2.3 1.2L14 21.5l-7.2 4.7A1.5 1.5 0 0 1 4.5 25V4.5a3 3 0 0 1 3-3z", 11.5],
  scroll: ["M5 2h18a2.5 2.5 0 0 1 0 5v14a2.5 2.5 0 0 1 0 5H5a2.5 2.5 0 0 1 0-5V7a2.5 2.5 0 0 1 0-5z", 14, "M5 7h18M5 21h18"],
};

/** The icon as plain SVG. `colors` are CSS variables on pages and hex values in share images, which have no CSS. */
export function badgeSvg(style: ProjectBadgeStyle, colors: { soft: string; solid: string; ink: string; white: string }, size?: number) {
  const [path, center = 14, detail] = shapes[style.shape], solid = style.ink === "solid", front = solid ? colors.white : colors.ink;
  const nodes: readonly SymbolNode[] = style.symbol === "letter" || style.symbol === "none" ? [] : projectSymbols[style.symbol];
  return <svg viewBox="0 0 28 28" width={size ?? "100%"} height={size ?? "100%"} fill="none" stroke={front} strokeLinecap="round" strokeLinejoin="round">
    <path d={path} fill={style.ink === "line" ? "none" : solid ? colors.solid : colors.soft} stroke={solid ? colors.solid : colors.ink} strokeWidth="1.2" />
    {detail && <path d={detail} strokeWidth="1" opacity={solid ? .6 : 1} />}
    {nodes.length > 0 && <g transform={`translate(${14 - 6.6} ${center - 6.6}) scale(.55)`} strokeWidth="1.9">{nodes.map(([tag, attributes], index) => createElement(tag, { ...attributes, key: index }))}</g>}
  </svg>;
}
/** How far down a letter sits, as a share of the height. */
export const badgeCenter = (shape: ProjectBadgeStyle["shape"]) => (shapes[shape][1] ?? 14) / 28;
export const badgeHex = (fill: ProjectBadgeStyle["fill"], ink: string, white: string) => ({ soft: hues[fill][0], solid: hues[fill][1], ink, white });

const sizes = { normal: "size-7 text-[13px]", switcher: "size-9 text-base", header: "size-10 text-lg sm:size-16 sm:text-3xl", preview: "size-16 text-3xl", fill: "size-full [container-type:size]" } as const;
/** Decorative: the project's name is always next to it. */
export function ProjectBadge({ slug, name, badge, size = "normal" }: { slug: string; name?: string; badge?: ProjectBadgeStyle | null; size?: keyof typeof sizes }) {
  const style = badge ?? automaticProjectBadge(name ?? slug);
  // A pale or dark shape keeps its own colors in dark mode; an outline takes the text color.
  const line = style.ink === "line" ? `var(--badge-line-${style.fill})` : "var(--art-ink)";
  return <span aria-hidden="true" data-project-badge data-automatic-badge={badge ? undefined : "true"} className={`relative inline-block shrink-0 ${sizes[size]}`}>
    {badgeSvg(style, { soft: `var(--hue-${style.fill}-soft)`, solid: `var(--hue-${style.fill})`, ink: line, white: "var(--art-white)" })}
    {style.symbol === "letter" && <bdi className={`absolute inset-x-0 -translate-y-1/2 text-center font-semibold leading-none ${size === "fill" ? "text-[48cqh]" : ""}`} style={{ top: `${badgeCenter(style.shape) * 100}%`, color: style.ink === "solid" ? "var(--art-white)" : line }}>{style.letter}</bdi>}
  </span>;
}
