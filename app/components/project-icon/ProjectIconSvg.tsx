import React, { useId } from "react";
import {
  PROJECT_ICON_TRACKING_MAP,
  getFontById,
  getPaletteById,
  hashProjectIconId,
  parseProjectIconConfig,
  DEFAULT_PROJECT_ICON_CONFIG,
} from "./catalog";
import type {
  ProjectIconConfig,
  ProjectIconEmblemId,
  ProjectIconFrameId,
  ProjectIconPalette,
  ProjectIconTextureId,
} from "./types";

export interface ProjectIconSvgProps {
  config: ProjectIconConfig;
  /** Rendered pixel width & height. */
  size?: number;
  className?: string;
  /** Accessible title. When omitted, renders aria-hidden="true". */
  title?: string;
  /**
   * Optional explicit ID prefix for deterministic SSR/multi-instance uniqueness.
   * Defaults to a hash of the config combined with React's useId().
   */
  idPrefix?: string;
  /** Subtle ambient shadow around the outer frame (ideal for hero sizes). */
  elevated?: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hasHebrewChars(text: string): boolean {
  return /[\u0590-\u05FF]/.test(text);
}

function gradientCoords(angleDeg: number): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const x1 = Math.round(50 - Math.cos(rad) * 50);
  const y1 = Math.round(50 - Math.sin(rad) * 50);
  const x2 = Math.round(50 + Math.cos(rad) * 50);
  const y2 = Math.round(50 + Math.sin(rad) * 50);
  return { x1: `${x1}%`, y1: `${y1}%`, x2: `${x2}%`, y2: `${y2}%` };
}

export function getFramePath(frame: ProjectIconFrameId, inset = 0): string {
  if (frame === "medallion") {
    const r = Math.max(20, 112 - inset);
    return `M 128 ${128 - r} A ${r} ${r} 0 1 1 127.99 ${128 - r} Z`;
  }
  if (frame === "soft-square") {
    const x = 18 + inset;
    const w = 220 - inset * 2;
    const r = Math.max(8, 30 - inset * 0.6);
    return `M ${x + r} ${x} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${x + r} V ${x + w - r} A ${r} ${r} 0 0 1 ${x + w - r} ${x + w} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${x + w - r} V ${x + r} A ${r} ${r} 0 0 1 ${x + r} ${x} Z`;
  }
  if (frame === "book-spine") {
    const l = 34 + inset;
    const r = 222 - inset;
    const t = 16 + inset;
    const b = 240 - inset;
    const rad = Math.max(6, 18 - inset * 0.5);
    return `M ${l + rad} ${t} H ${r - rad} A ${rad} ${rad} 0 0 1 ${r} ${t + rad} V ${b - rad} A ${rad} ${rad} 0 0 1 ${r - rad} ${b} H ${l + rad} A ${rad} ${rad} 0 0 1 ${l} ${b - rad} V ${t + rad} A ${rad} ${rad} 0 0 1 ${l + rad} ${t} Z`;
  }
  if (frame === "shield") {
    const s = inset * 0.9;
    return `M 128 ${18 + s} L ${216 - s} ${46 + s * 0.6} V ${124} C ${216 - s} ${182 - s * 0.4} ${176 - s * 0.5} ${219 - s * 0.6} 128 ${239 - s} C ${80 + s * 0.5} ${219 - s * 0.6} ${40 + s} ${182 - s * 0.4} ${40 + s} 124 V ${46 + s * 0.6} Z`;
  }
  if (frame === "open-folio") {
    const s = inset * 0.85;
    return `M 128 ${44 + s} C ${104} ${26 + s} ${64 + s} ${24 + s} ${22 + s} ${40 + s} V ${204 - s} C ${64 + s} ${188 - s} ${104} ${192 - s} 128 ${214 - s} C ${152} ${192 - s} ${192 - s} ${188 - s} ${234 - s} ${204 - s} V ${40 + s} C ${192 - s} ${24 + s} ${152} ${26 + s} 128 ${44 + s} Z`;
  }
  if (frame === "folder") {
    const s = inset * 0.7;
    return `M ${22 + s} ${66 + s} A 18 18 0 0 1 ${40 + s} ${48 + s} H ${104} L ${130} ${74 + s} H ${216 - s} A 18 18 0 0 1 ${234 - s} ${92 + s} V ${204 - s} A 18 18 0 0 1 ${216 - s} ${222 - s} H ${40 + s} A 18 18 0 0 1 ${22 + s} ${204 - s} Z`;
  }
  if (frame === "paper") {
    const s = inset * 0.75;
    return `M ${62 + s} ${18 + s} H ${166 - s * 0.5} L ${210 - s} ${62 + s * 0.5} V ${220 - s} A 18 18 0 0 1 ${192 - s} ${238 - s} H ${62 + s} A 18 18 0 0 1 ${44 + s} ${220 - s} V ${36 + s} A 18 18 0 0 1 ${62 + s} ${18 + s} Z`;
  }
  if (frame === "diamond") {
    const s = inset * 1.1;
    return `M 128 ${14 + s} L ${242 - s} 128 L 128 ${242 - s} L ${14 + s} 128 Z`;
  }
  if (frame === "hexagon") {
    const s = inset * 0.9;
    return `M ${66 + s * 0.5} ${24 + s} H ${190 - s * 0.5} L ${244 - s} 128 L ${190 - s * 0.5} ${232 - s} H ${66 + s * 0.5} L ${12 + s} 128 Z`;
  }
  if (frame === "triangle") {
    const s = inset * 1.05;
    return `M 128 ${20 + s} L ${238 - s} ${228 - s} H ${18 + s} Z`;
  }
  if (frame === "pentagon") {
    const s = inset * 0.95;
    return `M 128 ${18 + s} L ${238 - s} ${102 + s * 0.4} L ${192 - s * 0.6} ${230 - s} H ${64 + s * 0.6} L ${18 + s} ${102 + s * 0.4} Z`;
  }
  if (frame === "scroll") {
    const s = inset * 0.7;
    return `M ${54 + s} ${38 + s} H ${202 - s} A 26 26 0 0 1 ${228 - s} ${64 + s} V ${82} H ${192 - s} V ${204 - s} H ${66 + s} A 34 34 0 0 1 ${32 + s} ${170 - s} V ${152} H ${66 + s} V ${64 + s} A 26 26 0 0 0 ${40 + s} ${38 + s} Z`;
  }
  if (frame === "arch") {
    const s = inset * 0.85;
    return `M ${28 + s} ${236 - s} V ${120} A ${100 - s} ${100 - s} 0 0 1 ${228 - s} ${120} V ${236 - s} Z`;
  }
  if (frame === "tag") {
    const s = inset * 0.75;
    return `M ${30 + s} ${30 + s} H ${146} L ${236 - s} ${128} L ${128} ${236 - s} L ${30 + s} ${138} Z`;
  }
  // Default: Apple-inspired rounded squircle
  const a = 16 + inset;
  const b = 240 - inset;
  const c = 16 + inset + (56 - inset * 0.4);
  const d = 240 - inset - (56 - inset * 0.4);
  return `M 128 ${a} C ${d} ${a}, ${b} ${a}, ${b} ${c} V ${d} C ${b} ${b}, ${d} ${b}, 128 ${b} C ${c} ${b}, ${a} ${b}, ${a} ${d} V ${c} C ${a} ${a}, ${c} ${a}, 128 ${a} Z`;
}

function getEmblemCenterY(frame: ProjectIconFrameId, hasPill: boolean): number {
  let y = 128;
  if (frame === "shield") y = 121;
  else if (frame === "open-folio") y = 124;
  else if (frame === "folder") y = 140;
  else if (frame === "triangle") y = 152;
  else if (frame === "arch") y = 138;
  if (hasPill) y -= 10;
  return y;
}

function getEmblemCenterX(frame: ProjectIconFrameId): number {
  return frame === "book-spine" ? 136 : 128;
}

/**
 * Returns clean vector SVG markup for each custom emblem centered at (0,0) in ~(-52..52) box.
 */
export function renderEmblemMarkup(
  emblem: ProjectIconEmblemId,
  fg: string,
  fg2: string,
): string {
  fg=/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(fg)?fg:"#173659";
  fg2=/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(fg2)?fg2:fg;
  switch (emblem) {
    case "open-scroll":
      return `
        <path d="M-36 -30 H30 C37 -30 42 -25 42 -18 V24 H-24 C-31 24 -36 19 -36 12 Z" fill="none" stroke="${fg}" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M-46 -22 C-46 -28 -41 -33 -35 -33 C-29 -33 -24 -28 -24 -22 V28 C-24 34 -29 39 -35 39 C-41 39 -46 34 -46 28 Z" fill="${fg2}" fill-opacity="0.22" stroke="${fg}" stroke-width="5"/>
        <path d="M24 24 H42 C46 24 49 27 49 31 C49 35 46 39 41 39 H-32" fill="none" stroke="${fg}" stroke-width="5" stroke-linecap="round"/>
        <line x1="-10" y1="-12" x2="26" y2="-12" stroke="${fg2}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="-10" y1="2" x2="22" y2="2" stroke="${fg2}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="-10" y1="14" x2="12" y2="14" stroke="${fg2}" stroke-width="4.5" stroke-linecap="round"/>
      `;
    case "scripture-book":
      return `
        <path d="M0 -30 C-14 -39 -32 -39 -48 -31 V26 C-32 18 -14 18 0 28 Z" fill="${fg}" fill-opacity="0.14" stroke="${fg}" stroke-width="5.2" stroke-linejoin="round"/>
        <path d="M0 -30 C14 -39 32 -39 48 -31 V26 C32 18 14 18 0 28 Z" fill="${fg}" fill-opacity="0.06" stroke="${fg}" stroke-width="5.2" stroke-linejoin="round"/>
        <line x1="0" y1="-30" x2="0" y2="30" stroke="${fg}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M18 -34 V3 L25 -3 L32 3 V-33" fill="${fg2}" opacity="0.95"/>
        <line x1="-34" y1="-14" x2="-13" y2="-14" stroke="${fg2}" stroke-width="4" stroke-linecap="round"/>
        <line x1="-34" y1="-1" x2="-13" y2="-1" stroke="${fg2}" stroke-width="4" stroke-linecap="round"/>
        <line x1="-34" y1="12" x2="-18" y2="12" stroke="${fg2}" stroke-width="4" stroke-linecap="round"/>
        <path d="M-40 34 C-24 27 -11 28 0 36 C11 28 24 27 40 34" fill="none" stroke="${fg2}" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
      `;
    case "quill-nib":
      return `
        <path d="M0 -48 L26 -2 L14 38 H-14 L-26 -2 Z" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="5.2" stroke-linejoin="round"/>
        <line x1="0" y1="-48" x2="0" y2="-8" stroke="${fg}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="0" cy="-2" r="8" fill="${fg2}"/>
        <rect x="-18" y="36" width="36" height="10" rx="5" fill="${fg}" opacity="0.9"/>
        <path d="M-36 18 C-26 30 -18 35 -18 35 M36 18 C26 30 18 35 18 35" stroke="${fg2}" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
      `;
    case "olive-branch":
      return `
        <path d="M-28 42 C-16 14 2 -12 30 -40" fill="none" stroke="${fg}" stroke-width="5.2" stroke-linecap="round"/>
        <path d="M-12 18 C-30 16 -40 2 -38 -12 C-24 -10 -12 2 -12 18 Z" fill="${fg}" fill-opacity="0.24" stroke="${fg}" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M2 -2 C-16 -6 -24 -20 -20 -34 C-6 -30 4 -18 2 -2 Z" fill="${fg2}" fill-opacity="0.32" stroke="${fg}" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M-2 10 C16 12 28 24 28 38 C12 36 0 24 -2 10 Z" fill="${fg2}" fill-opacity="0.28" stroke="${fg}" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M12 -10 C28 -10 42 0 44 14 C30 14 16 4 12 -10 Z" fill="${fg}" fill-opacity="0.22" stroke="${fg}" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M24 -32 C22 -44 30 -50 40 -48 C40 -36 34 -30 24 -32 Z" fill="${fg2}" stroke="${fg}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="-18" cy="30" r="5" fill="${fg2}"/>
      `;
    case "menorah-light":
      return `
        <line x1="0" y1="-34" x2="0" y2="38" stroke="${fg}" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M-38 -20 C-38 8 -18 18 0 18 C18 18 38 8 38 -20" fill="none" stroke="${fg}" stroke-width="5" stroke-linecap="round"/>
        <path d="M-20 -22 C-20 -2 -10 6 0 6 C10 6 20 -2 20 -22" fill="none" stroke="${fg}" stroke-width="4.8" stroke-linecap="round"/>
        <path d="M-22 38 H22" stroke="${fg}" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M-12 38 L-8 31 H8 L12 38 Z" fill="${fg2}"/>
        <path d="M0 -48 C5 -41 5 -35 0 -33 C-5 -35 -5 -41 0 -48 Z" fill="${fg2}"/>
        <path d="M-20 -35 C-16 -29 -16 -24 -20 -22 C-24 -24 -24 -29 -20 -35 Z" fill="${fg2}"/>
        <path d="M20 -35 C24 -29 24 -24 20 -22 C16 -24 16 -29 20 -35 Z" fill="${fg2}"/>
        <path d="M-38 -33 C-34 -27 -34 -22 -38 -20 C-42 -22 -42 -27 -38 -33 Z" fill="${fg2}"/>
        <path d="M38 -33 C42 -27 42 -22 38 -20 C34 -22 34 -27 38 -33 Z" fill="${fg2}"/>
      `;
    case "compass-star":
      return `
        <circle cx="0" cy="0" r="40" fill="none" stroke="${fg2}" stroke-width="3.2" opacity="0.65"/>
        <polygon points="0,-46 11,-11 46,0 11,11 0,46 -11,11 -46,0 -11,-11" fill="${fg}" fill-opacity="0.2" stroke="${fg}" stroke-width="4.5" stroke-linejoin="round"/>
        <polygon points="0,-24 7,-7 24,0 7,7 0,24 -7,7 -24,0 -7,-7" fill="${fg2}"/>
        <circle cx="0" cy="0" r="6" fill="${fg}"/>
      `;
    case "columns-arch":
      return `
        <path d="M-38 -8 A38 38 0 0 1 38 -8" fill="none" stroke="${fg}" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M-26 -8 A26 26 0 0 1 26 -8" fill="none" stroke="${fg2}" stroke-width="3.5" opacity="0.8"/>
        <rect x="-38" y="-8" width="12" height="40" rx="2" fill="${fg}" fill-opacity="0.24" stroke="${fg}" stroke-width="4"/>
        <rect x="-6" y="-8" width="12" height="40" rx="2" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="4"/>
        <rect x="26" y="-8" width="12" height="40" rx="2" fill="${fg}" fill-opacity="0.24" stroke="${fg}" stroke-width="4"/>
        <line x1="-46" y1="34" x2="46" y2="34" stroke="${fg}" stroke-width="5.5" stroke-linecap="round"/>
        <line x1="-40" y1="44" x2="40" y2="44" stroke="${fg2}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="0" cy="-24" r="5" fill="${fg2}"/>
      `;
    case "hourglass":
      return `
        <line x1="-30" y1="-40" x2="30" y2="-40" stroke="${fg}" stroke-width="6" stroke-linecap="round"/>
        <line x1="-30" y1="40" x2="30" y2="40" stroke="${fg}" stroke-width="6" stroke-linecap="round"/>
        <path d="M-22 -40 C-22 -16 -6 -6 0 0 C6 -6 22 -16 22 -40 Z" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-22 40 C-22 16 -6 6 0 0 C6 6 22 16 22 40 Z" fill="${fg}" fill-opacity="0.12" stroke="${fg}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-12 -20 H12 L0 -6 Z" fill="${fg2}"/>
        <path d="M-15 36 L0 20 L15 36 Z" fill="${fg2}"/>
        <line x1="0" y1="0" x2="0" y2="20" stroke="${fg2}" stroke-width="3" stroke-dasharray="3 4"/>
      `;
    case "scales":
      return `
        <line x1="0" y1="-38" x2="0" y2="38" stroke="${fg}" stroke-width="5.2" stroke-linecap="round"/>
        <line x1="-38" y1="-22" x2="38" y2="-22" stroke="${fg}" stroke-width="5.2" stroke-linecap="round"/>
        <path d="M-22 38 H22" stroke="${fg}" stroke-width="5.5" stroke-linecap="round"/>
        <circle cx="0" cy="-38" r="6" fill="${fg2}"/>
        <path d="M-34 -22 L-46 10 H-22 Z" fill="${fg}" fill-opacity="0.14" stroke="${fg}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M34 -22 L22 10 H46 Z" fill="${fg}" fill-opacity="0.14" stroke="${fg}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M-47 10 A13 10 0 0 0 -21 10" fill="${fg2}" fill-opacity="0.85"/>
        <path d="M21 10 A13 10 0 0 0 47 10" fill="${fg2}" fill-opacity="0.85"/>
      `;
    case "feather":
      return `
        <path d="M34 -42 C4 -40 -26 -14 -30 22 L-38 44 L-16 34 C16 30 38 0 34 -42 Z" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-38 44 C-14 14 8 -10 30 -36" fill="none" stroke="${fg2}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M4 -8 L18 -4 M-10 8 L6 12 M16 -22 L28 -18" stroke="${fg2}" stroke-width="3.6" stroke-linecap="round" opacity="0.85"/>
      `;
    case "key":
      return `
        <circle cx="-22" cy="-22" r="19" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="5.5"/>
        <circle cx="-22" cy="-22" r="7" fill="${fg2}"/>
        <line x1="-8" y1="-8" x2="38" y2="38" stroke="${fg}" stroke-width="6" stroke-linecap="round"/>
        <path d="M18 18 L28 8 M30 30 L40 20" stroke="${fg2}" stroke-width="5.5" stroke-linecap="round"/>
      `;
    case "leaf":
      return `
        <path d="M-28 40 C-36 2 -12 -36 38 -42 C34 10 4 36 -28 40 Z" fill="${fg}" fill-opacity="0.2" stroke="${fg}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-32 44 C-8 16 12 -6 34 -34" fill="none" stroke="${fg2}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M-8 14 L-14 -4 M6 0 L22 2 M4 -16 L2 -26" stroke="${fg2}" stroke-width="3.6" stroke-linecap="round" opacity="0.8"/>
      `;
    case "magnifying-glass":
      return `
        <circle cx="-8" cy="-10" r="29" fill="${fg}" fill-opacity="0.14" stroke="${fg}" stroke-width="6"/>
        <path d="M-21 -19 A18 18 0 0 1 -2 -26" fill="none" stroke="${fg2}" stroke-width="4.2" stroke-linecap="round"/>
        <line x1="14" y1="12" x2="40" y2="38" stroke="${fg}" stroke-width="8" stroke-linecap="round"/>
        <line x1="20" y1="18" x2="34" y2="32" stroke="${fg2}" stroke-width="3.5" stroke-linecap="round"/>
      `;
    case "crown-crest":
      return `
        <path d="M-40 22 L-44 -14 L-18 2 L0 -32 L18 2 L44 -14 L40 22 Z" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="5" stroke-linejoin="round"/>
        <rect x="-38" y="28" width="76" height="10" rx="5" fill="${fg2}"/>
        <circle cx="0" cy="-38" r="5.5" fill="${fg2}"/>
        <circle cx="-44" cy="-18" r="4.5" fill="${fg2}"/>
        <circle cx="44" cy="-18" r="4.5" fill="${fg2}"/>
      `;
    case "none":
      return "";
    case "flame":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/></g>`;
    case "sparkle":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="${fg}" fill-opacity="0.16" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/></g>`;
    case "cross":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h4a1 1 0 0 1 1 1v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-4a1 1 0 0 1 1-1h4a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4a1 1 0 0 1-1-1V4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4a1 1 0 0 1-1 1z"/></g>`;
    case "heart":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/></g>`;
    case "sun":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" fill="${fg}" fill-opacity="0.2"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 5.66-1.41 1.41m12.73-12.73-1.41 1.41"/></g>`;
    case "moon":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="${fg}" fill-opacity="0.18" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></g>`;
    case "globe":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" fill="${fg}" fill-opacity="0.12"/><path d="M21.54 15H17a2 2 0 0 0-2 2v4.54"/><path d="M7 3.34V5a3 3 0 0 0 3 3 2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17"/><path d="M11 21.95V18a2 2 0 0 0-2-2 2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05"/></g>`;
    case "anchor":
      return `<g transform="translate(-44,-44) scale(3.67)" fill="none" stroke="${fg}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v16"/><path d="m19 13 2-1a9 9 0 0 1-18 0l2 1"/><path d="M9 11h6"/><circle cx="12" cy="4" r="2"/></g>`;
    case "monogram":
    default:
      return "";
  }
}

function renderTextureDefs(
  texture: ProjectIconTextureId,
  prefix: string,
  palette: ProjectIconPalette,
): string {
  const strokeTone = palette.isLight ? "#5C4934" : "#FFFFFF";
  if (texture === "fine-grain") {
    return `
      <filter id="${prefix}-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
    `;
  }
  if (texture === "linen") {
    return `
      <pattern id="${prefix}-linen" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 0 H12 M0 6 H12" stroke="${strokeTone}" stroke-width="1.25" opacity="0.34"/>
        <path d="M0 0 V12 M6 0 V12" stroke="${strokeTone}" stroke-width="1.1" opacity="0.24"/>
      </pattern>
    `;
  }
  if (texture === "subtle-grid") {
    return `
      <pattern id="${prefix}-grid" width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${strokeTone}" stroke-width="1.6" opacity="0.36"/>
        <circle cx="0" cy="0" r="1.8" fill="${strokeTone}" opacity="0.32"/>
      </pattern>
    `;
  }
  if (texture === "topo-wave") {
    return `
      <pattern id="${prefix}-wave" width="96" height="36" patternUnits="userSpaceOnUse">
        <path d="M0 18 Q24 2 48 18 T96 18" fill="none" stroke="${strokeTone}" stroke-width="2.1" opacity="0.38"/>
        <path d="M0 32 Q24 16 48 32 T96 32" fill="none" stroke="${strokeTone}" stroke-width="1.6" opacity="0.26"/>
      </pattern>
    `;
  }
  return "";
}

function renderTextureOverlay(
  texture: ProjectIconTextureId,
  frame: ProjectIconFrameId,
  prefix: string,
  palette: ProjectIconPalette,
  activeRim: string,
): string {
  const strokeTone = palette.isLight ? "#7A5D3B" : "#FFFFFF";
  if (texture === "fine-grain") {
    return `<rect width="256" height="256" filter="url(#${prefix}-grain)" opacity="${palette.isLight ? 0.28 : 0.34}" style="mix-blend-mode:overlay"/>`;
  }
  if (texture === "linen") {
    return `<rect width="256" height="256" fill="url(#${prefix}-linen)"/>`;
  }
  if (texture === "subtle-grid") {
    return `<rect width="256" height="256" fill="url(#${prefix}-grid)"/>`;
  }
  if (texture === "topo-wave") {
    return `<rect width="256" height="256" fill="url(#${prefix}-wave)"/>`;
  }
  if (texture === "radial-glow") {
    return `<ellipse cx="128" cy="108" rx="116" ry="102" fill="url(#${prefix}-glow)" opacity="0.56"/>`;
  }
  if (texture === "double-border") {
    const outer = getFramePath(frame, 10);
    const inner = getFramePath(frame, 18);
    return `
      <path d="${outer}" fill="none" stroke="${activeRim}" stroke-width="3.6" opacity="0.9"/>
      <path d="${inner}" fill="none" stroke="${strokeTone}" stroke-width="1.8" opacity="0.58"/>
    `;
  }
  return "";
}

function renderBookOrFolioStructure(
  frame: ProjectIconFrameId,
  palette: ProjectIconPalette,
): string {
  if (frame === "book-spine") {
    return `
      <rect x="34" y="16" width="24" height="224" fill="#000000" opacity="0.22"/>
      <line x1="58" y1="16" x2="58" y2="240" stroke="#FFFFFF" stroke-width="1.4" opacity="0.28"/>
      <line x1="56" y1="16" x2="56" y2="240" stroke="#000000" stroke-width="1.6" opacity="0.3"/>
      <rect x="210" y="24" width="12" height="208" rx="3" fill="${palette.isLight ? "#D8C6A7" : "#FFFFFF"}" opacity="${palette.isLight ? 0.55 : 0.14}"/>
    `;
  }
  if (frame === "open-folio") {
    return `
      <line x1="128" y1="42" x2="128" y2="214" stroke="#000000" stroke-width="2.2" opacity="0.18"/>
      <line x1="129.5" y1="42" x2="129.5" y2="214" stroke="#FFFFFF" stroke-width="1.2" opacity="0.24"/>
    `;
  }
  return "";
}

/**
 * Generates pure, self-contained SVG markup for rendering, downloading as `.svg`,
 * or rasterizing to high-resolution PNG (512px / 1024px) via Canvas.
 */
export function buildProjectIconSvgInner(
  config: ProjectIconConfig,
  idPrefix?: string,
): { prefix: string; innerHtml: string; framePath: string } {
  config = parseProjectIconConfig(config) ?? DEFAULT_PROJECT_ICON_CONFIG;
  idPrefix = idPrefix?.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100);
  const palette = getPaletteById(config.palette);
  const font = getFontById(config.font);
  const stableSeed = `${config.frame}-${config.palette}-${config.texture}-${config.emblem}-${config.accent}-${config.overlayMode}-${config.monogramText}-${config.badgeText}-${config.customForeground ?? ""}`;
  const prefix = (idPrefix ? `${idPrefix}-` : "dx-") + hashProjectIconId(stableSeed);
  const coords = gradientCoords(palette.angle);
  const framePath = getFramePath(config.frame, 0);
  const fg = config.customForeground || palette.foreground;
  const fg2 = config.customForeground || palette.foregroundSecondary;
  const activeRim = config.customForeground || palette.rimColor;
  const hasPill = config.accent === "pill" && config.badgeText.trim().length > 0;
  const cx = getEmblemCenterX(config.frame);
  const cy = getEmblemCenterY(config.frame, hasPill);
  const scale = Number.isFinite(config.emblemScale) ? config.emblemScale : 1;

  const cleanMonogram = [...config.monogramText.trim()].slice(0, 6).join("");
  const isRtl = hasHebrewChars(cleanMonogram) || Boolean(font.isRtlFriendly && hasHebrewChars(cleanMonogram));
  const monogramSize =
    cleanMonogram.length <= 1
      ? 92
      : cleanMonogram.length === 2
        ? 76
        : cleanMonogram.length === 3
          ? 58
          : cleanMonogram.length === 4
            ? 46
            : 38;
  const letterSpacing = PROJECT_ICON_TRACKING_MAP[config.tracking] ?? "0.02em";

  const stopsMarkup = palette.stops
    .map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`)
    .join("");

  const textureDefs = renderTextureDefs(config.texture, prefix, palette);
  const textureOverlay = renderTextureOverlay(config.texture, config.frame, prefix, palette, activeRim);
  const structuralDetails = renderBookOrFolioStructure(config.frame, palette);

  let centerpiece = "";
  const effectiveMode =
    config.emblem === "monogram" ? "monogram" : config.overlayMode;

  if (effectiveMode === "monogram") {
    centerpiece = `
      <text
        x="${cx}"
        y="${cy}"
        text-anchor="middle"
        dominant-baseline="central"
        fill="${fg}"
        font-family="${escapeXml(font.family)}"
        font-weight="${config.fontWeight}"
        font-size="${Math.round(monogramSize * scale)}"
        letter-spacing="${letterSpacing}"
        ${isRtl ? 'direction="rtl"' : ""}
      >${escapeXml(cleanMonogram)}</text>
    `;
  } else if (effectiveMode === "hybrid") {
    centerpiece = `
      <g transform="translate(${cx}, ${cy - 20}) scale(${(0.76 * scale).toFixed(3)})">
        ${renderEmblemMarkup(config.emblem, fg, fg2)}
      </g>
      <text
        x="${cx}"
        y="${cy + 38}"
        text-anchor="middle"
        dominant-baseline="central"
        fill="${fg}"
        font-family="${escapeXml(font.family)}"
        font-weight="${config.fontWeight}"
        font-size="${Math.round(Math.min(34, monogramSize * 0.56))}"
        letter-spacing="${letterSpacing}"
        ${isRtl ? 'direction="rtl"' : ""}
      >${escapeXml(cleanMonogram)}</text>
    `;
  } else {
    centerpiece = `
      <g transform="translate(${cx}, ${cy}) scale(${(1.12 * scale).toFixed(3)})">
        ${renderEmblemMarkup(config.emblem, fg, fg2)}
      </g>
    `;
  }

  let accentMarkup = "";
  if (config.accent === "rim") {
    const rimPath = getFramePath(config.frame, 3.5);
    accentMarkup = `<path d="${rimPath}" fill="none" stroke="${activeRim}" stroke-width="3.6" opacity="0.9"/>`;
  } else if (config.accent === "inner-emboss") {
    const bevelPath = getFramePath(framePath ? config.frame : "squircle", 2);
    accentMarkup = `
      <path d="${bevelPath}" fill="none" stroke="url(#${prefix}-bevel)" stroke-width="4" opacity="0.85"/>
    `;
  } else if (config.accent === "corner-spark") {
    const sparkX = config.frame === "medallion" ? 186 : 196;
    const sparkY = config.frame === "medallion" ? 68 : 60;
    accentMarkup = `
      <g transform="translate(${sparkX}, ${sparkY})">
        <path d="M0 -18 L4.5 -4.5 L18 0 L4.5 4.5 L0 18 L-4.5 4.5 L-18 0 L-4.5 -4.5 Z" fill="${palette.rimColor}"/>
        <circle cx="0" cy="0" r="2.6" fill="#FFFFFF"/>
      </g>
    `;
  } else if (hasPill) {
    const label = config.badgeText.trim().slice(0, 6).toUpperCase();
    const pillW = Math.max(66, label.length * 11 + 28);
    const pillX = cx - pillW / 2;
    const pillY = config.frame === "shield" ? 174 : 184;
    accentMarkup = `
      <g>
        <rect x="${pillX}" y="${pillY}" width="${pillW}" height="28" rx="14" fill="${palette.badgeBg}" opacity="0.96"/>
        <text
          x="${cx}"
          y="${pillY + 14.5}"
          text-anchor="middle"
          dominant-baseline="central"
          fill="${palette.badgeFg}"
          font-family='Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
          font-weight="700"
          font-size="13.5"
          letter-spacing="0.1em"
        >${escapeXml(label)}</text>
      </g>
    `;
  }

  const innerHtml = `
    <defs>
      <clipPath id="${prefix}-clip">
        <path d="${framePath}"/>
      </clipPath>
      <linearGradient id="${prefix}-bg" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">
        ${stopsMarkup}
      </linearGradient>
      <radialGradient id="${prefix}-glow" cx="50%" cy="32%" r="68%">
        <stop offset="0%" stop-color="${palette.glowColor}" stop-opacity="0.85"/>
        <stop offset="100%" stop-color="${palette.glowColor}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${prefix}-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${palette.isLight ? 0.4 : 0.22}"/>
        <stop offset="48%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="${palette.isLight ? 0.08 : 0.22}"/>
      </linearGradient>
      <linearGradient id="${prefix}-bevel" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.72"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.35"/>
      </linearGradient>
      ${textureDefs}
    </defs>
    <g clip-path="url(#${prefix}-clip)">
      <rect width="256" height="256" fill="url(#${prefix}-bg)"/>
      <rect width="256" height="256" fill="url(#${prefix}-glow)" opacity="0.18"/>
      ${textureOverlay}
      ${structuralDetails}
      <rect width="256" height="256" fill="url(#${prefix}-sheen)"/>
      ${centerpiece}
      ${accentMarkup}
    </g>
    <path d="${framePath}" fill="none" stroke="${palette.isLight ? "#CBB99B" : "#FFFFFF"}" stroke-opacity="${palette.isLight ? 0.55 : 0.14}" stroke-width="1.2"/>
  `;

  return { prefix, innerHtml, framePath };
}

/**
 * Generates a standalone downloadable SVG string (e.g., for export & OG card generation).
 */
export function renderProjectIconSvgString(
  config: ProjectIconConfig,
  size = 512,
  title = "DrashX Project Icon",
  idPrefix = "dxexp",
): string {
  size=Number.isFinite(size)?Math.max(1,Math.min(4096,Math.round(size))):512;
  const { innerHtml } = buildProjectIconSvgInner(config, idPrefix);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${size}" height="${size}" role="img" aria-label="${escapeXml(title)}">${innerHtml}</svg>`;
}

/**
 * Crisp, layered, deterministic SVG renderer for DrashX project icons.
 * Looks razor-sharp at 24px list icons and luxurious at 256px–512px hero sizes.
 */
export const ProjectIconSvg: React.FC<ProjectIconSvgProps> = ({
  config,
  size = 256,
  className,
  title,
  idPrefix,
  elevated = false,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const safePrefix = `dx-${reactId}-${idPrefix?.replace(/[^a-zA-Z0-9_-]/g, "") ?? ""}`;
  const { innerHtml } = buildProjectIconSvgInner(config, safePrefix);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={
        elevated
          ? {
              filter: "drop-shadow(0 18px 34px rgba(15, 23, 42, 0.16)) drop-shadow(0 4px 10px rgba(15, 23, 42, 0.08))",
            }
          : undefined
      }
      dangerouslySetInnerHTML={{ __html: innerHtml }}
    />
  );
};
