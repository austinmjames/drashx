/**
 * DrashX Avatar Builder — Type Definitions (v4)
 * Merged 1-to-1 with live DrashX custom-avatar-builder schema (v1/v2 legacy + slotted + v3 studio).
 * Backwards-compatible with v1, v2, and v3 configs.
 */

export const AVATAR_CONFIG_VERSION = 4 as const;

export type AvatarThemeRing = 'light' | 'sepia' | 'dark';

export type BackgroundId =
  | 'soft-slate'
  | 'solid-blue'
  | 'warm-cream'
  | 'sage'
  | 'lavender'
  | 'sunset'
  | 'ocean'
  | 'forest'
  | 'dusk'
  | 'vibrant-rainbow'
  | 'parchment'
  | 'midnight'
  | 'violet'
  | 'teal'
  | 'gold'
  | 'rose'
  | 'peach'
  | 'cyan'
  | 'plain-white'
  | 'plain-gray'
  | 'plain-sand'
  | 'pastel-mint'
  | 'pastel-lilac'
  | 'pastel-pink'
  | 'pastel-sky'
  | 'pastel-lemon'
  | 'gradient-dawn'
  | 'gradient-slate';

export type FaceShapeId = 'oval' | 'round' | 'square' | 'heart' | 'diamond' | 'long';

export type AgeAppearanceId = 'youth' | 'adult' | 'middle-aged' | 'senior';

export type SkinToneId =
  | 'porcelain'
  | 'fair-warm'
  | 'light-peach'
  | 'light-olive'
  | 'golden-sand'
  | 'warm-honey'
  | 'caramel'
  | 'rich-amber'
  | 'deep-espresso'
  | 'midnight-cocoa';

export type HairstyleId =
  | 'none'
  | 'buzz'
  | 'crop'
  | 'side-part'
  | 'slicked-back'
  | 'curly-short'
  | 'bob'
  | 'shoulder-long'
  | 'long-wavy'
  | 'ponytail'
  | 'bun'
  | 'man-bun'
  | 'afro'
  | 'braids'
  | 'dreadlocks'
  | 'sidelocks'
  | 'pixie'
  | 'mohawk'
  | 'mullet'
  | 'mid-fade'
  | 'skin-fade-pomp'
  | 'taper-fade-curls'
  | 'textured-quiff'
  | 'messy-short'
  | 'messy-medium'
  | 'messy-long'
  | 'polished-chignon'
  | 'spiky-crop'
  | 'widows-peak-crop'
  | 'side-swept-crop'
  | 'curly-undercut'
  | 'diagonal-fringe'
  | 'wavy-quiff'
  | 'squared-pomp'
  | 'forward-fringe'
  | 'sleek-lob'
  | 'executive-part'
  | 'curtain-bangs'
  | 'shag-layers'
  | 'half-up-half-down'
  | 'french-braid'
  | 'crew-cut'
  | 'scholarly-swept'
  | 'wavy-mid'
  | 'undercut';

export type HairColorId =
  | 'jet-black'
  | 'dark-espresso'
  | 'chestnut'
  | 'medium-brown'
  | 'warm-auburn'
  | 'natural-red'
  | 'honey-blonde'
  | 'platinum-blonde'
  | 'silver-gray'
  | 'white'
  | 'white-gray'
  | 'salt-and-pepper'
  | 'slate-blue'
  | 'burgundy-plum'
  | 'vibrant-red'
  | 'pink'
  | 'blue'
  | 'green';

export type HairToneStyleId =
  | 'solid'
  | 'ombre'
  | 'highlights'
  | 'split'
  | 'salt-pepper';

export type FacialHairId =
  | 'none'
  | 'stubble'
  | 'mustache'
  | 'pencil-mustache'
  | 'chevron-mustache'
  | 'handlebar'
  | 'horseshoe'
  | 'walrus-mustache'
  | 'parted-mustache'
  | 'sideburns'
  | 'goatee'
  | 'short-beard'
  | 'full-beard'
  | 'van-dyke'
  | 'boxed-beard'
  | 'lumberjack-beard'
  | 'connected-beard'
  | 'scholar-beard'
  | 'long-beard';

export type EyeStyleId =
  | 'classic'
  | 'almond'
  | 'round'
  | 'narrow'
  | 'wide'
  | 'upturned'
  | 'downturned'
  | 'hooded'
  | 'monolid'
  | 'deep-set'
  | 'warm-smile'
  | 'focused'
  | 'wink'
  | 'lash-almond'
  | 'doe-lashes'
  | 'glam-wink'
  | 'fluttery';

export type EyeColorId =
  | 'espresso'
  | 'dark-brown'
  | 'black'
  | 'hazel'
  | 'amber'
  | 'sage-green'
  | 'ocean-blue'
  | 'slate-gray'
  | 'pure-white'
  | 'pure-black';

export type EyebrowStyleId =
  | 'natural'
  | 'soft-arch'
  | 'thick'
  | 'straight'
  | 'rounded'
  | 'angled'
  | 'thoughtful'
  | 'raised';

export type EyebrowThicknessId = 'natural' | 'thin' | 'medium' | 'thick';

export type NoseStyleId = 'straight' | 'small' | 'rounded' | 'broad' | 'long';

export type MouthStyleId =
  | 'gentle-smile'
  | 'warm-grin'
  | 'neutral'
  | 'thoughtful'
  | 'open-laugh'
  | 'serene'
  | 'smirk'
  | 'curious'
  | 'lipstick-lips'
  | 'kissy-face';

export type LipFullnessId = 'neutral' | 'full' | 'thin';

export type LipstickColorId = 'none' | 'rose' | 'red' | 'berry' | 'plum' | 'coral' | 'nude';

export type FrecklesId =
  | 'none'
  | '6-light'
  | '6-dark'
  | '12-light'
  | '12-dark'
  | '18-light'
  | '18-dark'
  | '24-light'
  | '24-dark';

export type MoleId = 'none' | 'left-cheek' | 'right-cheek' | 'near-lip' | 'under-lip' | 'upper-cheek';

export type PeyotId = 'none' | 'small' | 'medium' | 'long';

export type MustacheId =
  | 'none'
  | 'stubble'
  | 'pencil-mustache'
  | 'chevron-mustache'
  | 'handlebar'
  | 'horseshoe'
  | 'classic-mustache'
  | 'parted-mustache'
  | 'walrus-mustache';

export type BeardId =
  | 'none'
  | 'five-oclock-shadow'
  | 'stubble'
  | 'goatee'
  | 'lumberjack-beard'
  | 'boxed-beard'
  | 'van-dyke'
  | 'short-beard'
  | 'full-beard'
  | 'connected-beard'
  | 'long-beard'
  | 'sideburns'
  | 'horseshoe';

export type EyewearId =
  | 'none'
  | 'small-round'
  | 'round-wire'
  | 'classic'
  | 'square'
  | 'rectangular'
  | 'horn-rimmed'
  | 'aviator'
  | 'cat-eye'
  | 'browline'
  | 'tinted-shades'
  | 'aviator-shades'
  | 'round-shades'
  | 'square-shades'
  | 'sport-shades'
  | 'ski-goggles';

export type EyewearColorId =
  | 'obsidian'
  | 'tortoise'
  | 'gold-wire'
  | 'silver-wire'
  | 'drashx-blue'
  | 'crimson';

export type HeadwearId =
  | 'none'
  | 'beanie'
  | 'beanie-pom'
  | 'kippah-small'
  | 'kippah-large'
  | 'flat-cap'
  | 'academic-cap'
  | 'baseball-cap'
  | 'trucker-cap-forward'
  | 'trucker-cap-sideways'
  | 'trucker-cap-backwards'
  | 'crown'
  | 'tiara'
  | 'papal-mitre'
  | 'fedora'
  | 'fedora-wide'
  | 'niqab'
  | 'hijab'
  | 'nun-veil'
  | 'burqa'
  | 'shtreimel'
  | 'kufi'
  | 'turban'
  | 'headscarf'
  | 'tichel'
  | 'biretta'
  | 'zucchetto'
  | 'glasses-chain'
;

export type HeadwearColorId =
  | 'navy'
  | 'charcoal'
  | 'cream'
  | 'burgundy'
  | 'sage'
  | 'royal-blue'
  | 'ochre'
  | 'plum'
  | 'black'
  | 'brown'
  | 'gray'
  | 'white'
  | 'olive'
  | 'gold';

export type OutfitId =
  | 'sweater'
  | 'sweatshirt'
  | 'robe'
  | 'blazer-tshirt'
  | 'blazer-open-shirt'
  | 'v-neck'
  | 'turtleneck'
  | 't-shirt'
  | 'polo'
  | 'button-up'
  | 'hoodie'
  | 'blazer'
  | 'suit-open'
  | 'suit-buttoned'
  | 'suit-tie'
  | 'jacket'
  | 'jacket-open-shirt'
  | 'jacket-vneck'
  | 'button-down'
  | 'cardigan'
  | 'scholarly-robe'
  | 'casual-sports-coat'
  | 'winter-coat'
  | 'tallit'
  | 'pastor-robe'
  | 'clerical-shirt'
  | 'cassock'
  | 'missionary-shirt'
  | 'thobe'
  | 'blouse'
  | 'kittel'
  | 'abaya'
  | 'burqa';

export type OutfitColorId =
  | 'pure-white'
  | 'black'
  | 'soft-slate'
  | 'drashx-blue'
  | 'deep-navy'
  | 'forest-green'
  | 'terracotta'
  | 'warm-oatmeal'
  | 'burgundy'
  | 'sage-mist'
  | 'plum-ink'
  | 'charcoal'
  | 'olive'
  | 'ochre'
  | 'teal'
  | 'lavender'
  | 'rust'
  | 'white';

export type JewelryColorId = 'gold' | 'silver';

export type ExtraId =
  | 'none'
  | 'earrings'
  | 'earring-hoop'
  | 'earring-drop'
  | 'gauge-medium'
  | 'gauge-large'
  | 'necklace'
  | 'necklace-chain'
  | 'necklace-cross'
  | 'necklace-star-of-david'
  | 'necklace-crescent-moon'
  | 'scarf'
  | 'necktie'
  | 'necktie-red'
  | 'necktie-black'
  | 'necktie-white'
  | 'monocle'
  | 'shoulder-duck'
  | 'party-horn'
  | 'cigar'
  | 'halo'
  | 'angel-wings'
  | 'demon-wings'
  | 'bow-tie'
  | 'bow-tie-red'
  | 'bow-tie-black'
  | 'bow-tie-white'
  | 'earbuds'
  | 'tallit'
  | 'headphones'
  | 'hearing-aid'
  | 'hair-clip'
  | 'pins'
  | 'book-badge'
  | 'name-badge'
  | 'eye-patch'
  | 'sparkles';

export interface FaceMetrics {
  rx: number;
  ry: number;
  jawScale: number;
  templeX: number;
  crownY: number;
  earX: number;
  chinY: number;
  neckW: number;
}

export type WrinkleTypeId = 'none' | 'forehead' | 'crows-feet' | 'smile-lines' | 'full-aged';
export type WrinkleIntensityId = 'light' | 'medium' | 'strong';
export type AgeStageId = 'no-blush' | 'youth' | 'light-texture' | 'weathered' | 'elder';
export type ScarId = 'none' | 'temple' | 'outer-cheek' | 'jawline' | 'black-eye' | 'vitiligo' | 'vitiligo-light' | 'vitiligo-medium' | 'vitiligo-heavy' | 'brow-cut' | 'cheek' | 'nose-bridge';

export interface AvatarConfig {
  version: number;
  presentation?: 'neutral'|'masculine'|'feminine';
  background: BackgroundId;
  faceShape: FaceShapeId;
  ageAppearance: AgeAppearanceId;
  skinTone: SkinToneId;
  ageStage?: AgeStageId;
  wrinkleType?: WrinkleTypeId;
  wrinkleIntensity?: WrinkleIntensityId;
  scar?: ScarId;
  hairstyle: HairstyleId;
  hairColor: HairColorId;
  hairColorSecondary?: HairColorId;
  hairToneStyle?: HairToneStyleId;
  peyot: PeyotId;
  facialHair: FacialHairId;
  mustache: MustacheId;
  beard: BeardId;
  facialHairColor: HairColorId;
  eyes: EyeStyleId;
  eyeColor: EyeColorId;
  eyeSpacing?: 'close'|'normal'|'wide';
  earSize?: 'small'|'medium'|'large';
  earShape?: 'oval'|'round'|'pointed';
  eyebrows: EyebrowStyleId;
  eyebrowThickness: EyebrowThicknessId;
  nose: NoseStyleId;
  mouth: MouthStyleId;
  lipFullness: LipFullnessId;
  lipstickColor: LipstickColorId;
  freckles: FrecklesId;
  mole: MoleId;
  eyewear: EyewearId;
  eyewearColor: EyewearColorId;
  headwear: HeadwearId;
  headwearColor: HeadwearColorId;
  headwearSecondaryColor?: HeadwearColorId;
  outfit: OutfitId;
  outfitColor: OutfitColorId;
  outfitSecondaryColor?: OutfitColorId;
  jewelryColor: JewelryColorId;
  extras: ExtraId[];
}

export type CategoryKey =
  | 'background'
  | 'face'
  | 'hair'
  | 'color'
  | 'facialHair'
  | 'eyes'
  | 'glasses'
  | 'hats'
  | 'outfits'
  | 'extras';

export interface OptionMeta<TId extends string = string> {
  id: TId;
  label: string;
  description?: string;
  swatch?: string;
  swatchGradient?: string[];
}

export interface SkinToneMeta extends OptionMeta<SkinToneId> {
  base: string;
  shadow: string;
  highlight: string;
  blush: string;
  neck: string;
}

export interface HairColorMeta extends OptionMeta<HairColorId> {
  base: string;
  highlight: string;
  shadow: string;
}

export interface OutfitColorMeta extends OptionMeta<OutfitColorId> {
  base: string;
  shadow: string;
  accent: string;
  collar: string;
}

export interface BackgroundMeta extends OptionMeta<BackgroundId> {
  type: 'solid' | 'linear' | 'radial';
  stops: { offset: string; color: string }[];
  orbColor?: string;
  orbOpacity?: number;
}

export interface AvatarBuilderProps {
  initialConfig?: Partial<AvatarConfig>;
  onSave?: (config: AvatarConfig, svgMarkup: string) => void | Promise<void>;
  onChange?: (config: AvatarConfig) => void;
  defaultRing?: AvatarThemeRing;
  displayName?: string;
  displayHandle?: string;
  className?: string;
}

export interface AvatarSvgProps {
  config: AvatarConfig;
  size?: number | string;
  className?: string;
  title?: string;
  idPrefix?: string;
  circular?: boolean;
}

export interface AvatarPreviewModalProps {
  open: boolean;
  onClose: () => void;
  config: AvatarConfig;
  displayName?: string;
  displayHandle?: string;
  themeRing?: AvatarThemeRing;
}
