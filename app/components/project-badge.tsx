import { createElement } from "react";
import parts from "@/data/project-icon-parts.json";
import { automaticProjectBadge, type ProjectBadgeStyle } from "@/lib/project-badge";
import { projectSymbols, type SymbolNode } from "@/lib/project-symbols";

type Part = readonly [tag: string, width: number, attributes: Readonly<Record<string, string>>];
/** The artwork (design/project-icon-parts.svg), in a 256 by 256 box. */
const art = parts as unknown as Record<"shapes" | "frames" | "accents", Record<string, readonly Part[]>>, symbols = { ...parts.study, ...parts.faith } as unknown as Record<string, readonly Part[]>;
const lucide: Record<string, readonly SymbolNode[]> = projectSymbols;
/** How large the symbol may be in each shape, how large a frame or accent may be, and where the middle sits. */
const room: Record<ProjectBadgeStyle["shape"], [symbol: number, extra: number, middle?: number]> = {
  none: [1.5, 1.05], circle: [1.2, .92], "double-circle": [1.05, .86], "rounded-square": [1.25, 1], squircle: [1.25, .98], square: [1.25, 1], hexagon: [1.15, .9], octagon: [1.2, .95], diamond: [.95, .7],
  shield: [1.05, .74, 118], "gothic-arch": [1.05, .78, 144], "horseshoe-arch": [1.1, .8, 134], scroll: [.8, .55], "stone-tablet": [1.1, .8, 136], rosette: [1.1, .85], pill: [.95, .62],
};
/** Letters and symbols step back a little when something is drawn around them. */
const fit = (style: ProjectBadgeStyle) => {
  const [largest, extra, middle = 128] = room[style.shape];
  return { scale: Math.min(largest, style.frame === "none" ? 9 : .88 * extra, style.accent === "none" ? 9 : .95 * extra), extra, middle };
};

const filled = (style: ProjectBadgeStyle) => style.fill !== "none" && style.shape !== "none";
/** The line and background for share images, which take plain values only. */
export const badgePaint = (style: ProjectBadgeStyle, ink: string, paper: string) => filled(style) ? { line: paper, background: ink } : { line: ink };

/** The icon as SVG, in the color of the text around it. Compact sizes use slightly
 * heavier lines, but keep the complete saved artwork (including standalone details). */
export function badgeSvg(style: ProjectBadgeStyle, color = "currentColor", size?: number, weight = 1.4, plain = false, background = filled(style) ? "var(--bg-inverted)" : undefined) {
  const shown = plain ? { ...style, frame: "none", accent: "none" } as const : style, { scale, extra, middle } = fit(shown);
  const [outline, ...inside] = art.shapes[style.shape] ?? [];
  const draw = (nodes: readonly Part[] | undefined, key: string, grow = 1) => nodes?.map(([tag, width, attributes], index) => {
    // Small solid detail dots can otherwise vanish below one device pixel. Give
    // them the same optical boost as the compact linework, not a new shape.
    const compactDot = weight >= 2 && !width && tag === "circle" && (key === "frame" || key === "accent");
    return createElement(tag, { ...attributes, key: key + index, ...width ? { strokeWidth: width * weight / grow } : { fill: color, stroke: "none", ...(compactDot ? { r: Math.max(Number(attributes.r), Number(attributes.r) * weight / grow) } : {}) } });
  });
  const around = (by: number) => `translate(128 ${middle}) scale(${by}) translate(-128 -128)`;
  return <svg viewBox="0 0 256 256" width={size ?? "100%"} height={size ?? "100%"} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
    {outline && createElement(outline[0], { ...outline[2], strokeWidth: outline[1] * weight, ...background ? { fill: background, stroke: background } : {} })}
    {draw(inside, "inside")}
    {shown.frame !== "none" && <g transform={around(extra)}>{draw(art.frames[shown.frame], "frame", extra)}</g>}
    {style.symbol in symbols && <g transform={around(scale)}>{draw(symbols[style.symbol], "symbol", scale)}</g>}
    {style.symbol in lucide && <g transform={`translate(${128 - 54 * scale} ${middle - 54 * scale}) scale(${4.5 * scale})`} strokeWidth={4 * weight / (4.5 * scale)}>{lucide[style.symbol].map(([tag, attributes], index) => createElement(tag, { ...attributes, key: index }))}</g>}
    {shown.accent !== "none" && <g transform={around(extra)}>{draw(art.accents[shown.accent], "accent", extra)}</g>}
  </svg>;
}
/** Where a letter's middle sits and how tall it is, as shares of the icon. */
export const badgeLetter = (style: ProjectBadgeStyle, plain = false) => {
  const { scale, middle } = fit(plain ? { ...style, frame: "none", accent: "none" } : style);
  return { middle: middle / 256, size: .42 * Math.min(scale, 1.25) };
};

const sizes = { normal: ["size-7", 2.2], switcher: ["size-9", 2], header: ["size-10 sm:size-16", 1.6], preview: ["size-16", 1.4], fill: ["size-full", 1.4] } as const;
/** Decorative: the project's name is always next to it. */
export function ProjectBadge({ slug, name, badge, size = "normal" }: { slug: string; name?: string; badge?: ProjectBadgeStyle | null; size?: keyof typeof sizes }) {
  const style = badge ?? automaticProjectBadge(name ?? slug);
  const [box, weight] = sizes[size], letter = badgeLetter(style);
  return <span aria-hidden="true" data-project-badge data-automatic-badge={badge ? undefined : "true"} className={`relative inline-block shrink-0 ${filled(style) ? "text-fg-inverted" : "text-fg-primary"} [container-type:size] ${box}`}>
    {badgeSvg(style, undefined, undefined, weight)}
    {style.symbol === "letter" && <bdi className="absolute inset-x-0 -translate-y-1/2 text-center font-semibold leading-none" style={{ top: `${letter.middle * 100}%`, fontSize: `${letter.size * 100}cqh` }}>{style.letter}</bdi>}
  </span>;
}
