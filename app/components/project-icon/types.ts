export type ProjectIconFrameId =
  | "squircle"
  | "book-spine"
  | "medallion"
  | "shield"
  | "soft-square"
  | "open-folio"
  | "folder"
  | "paper"
  | "diamond"
  | "hexagon"
  | "triangle"
  | "pentagon"
  | "scroll"
  | "arch"
  | "tag";

export type ProjectIconPaletteId =
  | "midnight-navy"
  | "drashx-royal"
  | "warm-parchment"
  | "terracotta"
  | "forest-sage"
  | "plum-scholar"
  | "slate-graphite"
  | "gold-foil"
  | "dawn-gradient"
  | "emerald"
  | "crimson-library"
  | "vibrant-spectrum"
  | "fill-none"
  | "fill-blue"
  | "fill-violet"
  | "fill-teal"
  | "fill-gold"
  | "fill-slate"
  | "fill-white"
  | "fill-black"
  | "fill-peach"
  | "fill-rose"
  | "fill-mint"
  | "fill-sky"
  | "fill-lavender"
  | "fill-butter"
  | "fill-coral"
  | "fill-sand"
  | "fill-pink"
  | "fill-red"
  | "fill-orange"
  | "fill-green"
  | "fill-cyan"
  | "fill-purple"
  | "fill-neon-yellow"
  | "fill-neon-green"
  | "fill-neon-pink"
  | "fill-neon-cyan";

export type ProjectIconTextureId =
  | "none"
  | "fine-grain"
  | "linen"
  | "subtle-grid"
  | "topo-wave"
  | "radial-glow"
  | "double-border";

export type ProjectIconEmblemId =
  | "none"
  | "open-scroll"
  | "scripture-book"
  | "quill-nib"
  | "olive-branch"
  | "menorah-light"
  | "compass-star"
  | "columns-arch"
  | "hourglass"
  | "scales"
  | "feather"
  | "key"
  | "leaf"
  | "magnifying-glass"
  | "crown-crest"
  | "flame"
  | "sparkle"
  | "cross"
  | "heart"
  | "sun"
  | "moon"
  | "globe"
  | "anchor"
  | "monogram";

export type ProjectIconInkId =
  | "navy" | "plum" | "forest" | "umber" | "charcoal" | "black" | "white"
  | "red" | "blue" | "teal" | "purple" | "orange" | "pink" | "cyan" | "green"
  | "slate" | "gray"
  | "pastel-pink" | "pastel-blue" | "pastel-mint" | "pastel-yellow"
  | "neon-pink" | "neon-green" | "neon-yellow" | "neon-cyan";

export interface ProjectIconInkDef {
  id: ProjectIconInkId;
  name: string;
  hex: string;
  edgeHex: string;
}

export type ProjectIconAccentId =
  | "none"
  | "rim"
  | "pill"
  | "corner-spark"
  | "inner-emboss";

export type ProjectIconFontId =
  | "editorial-serif"
  | "modern-sans"
  | "hebrew-display"
  | "greek-classical"
  | "mono-archival";

export type ProjectIconFontWeight = 400 | 500 | 600 | 700 | 800;

export type ProjectIconTracking = "tight" | "normal" | "wide" | "editorial";

export type ProjectIconPreviewSurface = "light" | "sepia" | "dark";

export type ProjectIconOverlayMode = "emblem" | "monogram" | "hybrid";

/**
 * Optional passthrough for existing DrashX DB records
 * (e.g., legacy `ProjectBadgeSettings` single-icon + single-character records).
 */
export interface ProjectIconLegacyMeta {
  icon?: string;
  glyph?: string;
  color?: string;
  version?: number;
  source?: string;
  [key: string]: unknown;
}

/**
 * Serializable, extensible configuration for a DrashX Project Icon.
 */
export interface ProjectIconConfig {
  schemaVersion: 1;
  frame: ProjectIconFrameId;
  palette: ProjectIconPaletteId;
  texture: ProjectIconTextureId;
  emblem: ProjectIconEmblemId;
  accent: ProjectIconAccentId;
  overlayMode: ProjectIconOverlayMode;
  monogramText: string;
  font: ProjectIconFontId;
  fontWeight: ProjectIconFontWeight;
  tracking: ProjectIconTracking;
  badgeText: string;
  emblemScale: number;
  /** Optional custom tint override for the emblem/foreground (valid CSS hex). */
  customForeground?: string;
  /** Optional passthrough for existing DB records so migrations stay lossless. */
  legacyMeta?: ProjectIconLegacyMeta;
}

export interface PaletteStop {
  offset: string;
  color: string;
}

export interface ProjectIconPalette {
  id: ProjectIconPaletteId;
  name: string;
  description: string;
  angle: number;
  stops: PaletteStop[];
  glowColor: string;
  foreground: string;
  foregroundSecondary: string;
  rimColor: string;
  badgeBg: string;
  badgeFg: string;
  isLight: boolean;
  swatchCss: string;
}

export interface ProjectIconFrameDef {
  id: ProjectIconFrameId;
  name: string;
  description: string;
}

export interface ProjectIconTextureDef {
  id: ProjectIconTextureId;
  name: string;
  description: string;
}

export interface ProjectIconEmblemDef {
  id: ProjectIconEmblemId;
  name: string;
  category: "texts" | "scholarship" | "heritage" | "type";
  description: string;
}

export interface ProjectIconAccentDef {
  id: ProjectIconAccentId;
  name: string;
  description: string;
}

export interface ProjectIconFontDef {
  id: ProjectIconFontId;
  name: string;
  sample: string;
  family: string;
  isRtlFriendly?: boolean;
}

export interface ProjectIconPreset {
  id: string;
  name: string;
  subtitle: string;
  config: Omit<ProjectIconConfig, "schemaVersion" | "legacyMeta">;
}
