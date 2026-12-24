/**
 * DrashX Avatar Builder — Comprehensive Option Catalog (v4)
 * Merged 1-to-1 with live DrashX custom-avatar-builder (lib/custom-avatar.ts).
 * Default starts bare/bald ("everything off").
 * Zero removed options from either v3 or the user's live editor.
 */

import {
  AVATAR_CONFIG_VERSION,
  type AgeAppearanceId,
  type AvatarConfig,
  type BackgroundId,
  type BackgroundMeta,
  type CategoryKey,
  type EyebrowStyleId,
  type EyebrowThicknessId,
  type EyeColorId,
  type EyeStyleId,
  type EyewearColorId,
  type EyewearId,
  type ExtraId,
  type FaceShapeId,
  type FacialHairId,
  type FrecklesId,
  type HairColorId,
  type HairColorMeta,
  type HairToneStyleId,
  type HairstyleId,
  type HeadwearColorId,
  type HeadwearId,
  type JewelryColorId,
  type LipFullnessId,
  type LipstickColorId,
  type MoleId,
  type BeardId,
  type MouthStyleId,
  type MustacheId,
  type NoseStyleId,
  type OptionMeta,
  type OutfitColorId,
  type OutfitColorMeta,
  type OutfitId,
  type PeyotId,
  type SkinToneId,
  type SkinToneMeta,
} from './types';

export const BACKGROUNDS: BackgroundMeta[] = [
  { id: 'soft-slate', label: 'Soft Slate', type: 'linear', stops: [{ offset: '0%', color: '#EDF2F7' }, { offset: '100%', color: '#C8D6E5' }], swatchGradient: ['#EDF2F7', '#C8D6E5'], orbColor: '#FFFFFF', orbOpacity: 0.45 },
  { id: 'solid-blue', label: 'Solid Blue', type: 'radial', stops: [{ offset: '0%', color: '#3B8BF4' }, { offset: '100%', color: '#1A73E8' }], swatch: '#1A73E8', orbColor: '#93C5FD', orbOpacity: 0.25 },
  { id: 'warm-cream', label: 'Warm Cream', type: 'linear', stops: [{ offset: '0%', color: '#FDF9F2' }, { offset: '100%', color: '#E8DAC2' }], swatchGradient: ['#FDF9F2', '#E8DAC2'], orbColor: '#FFFFFF', orbOpacity: 0.5 },
  { id: 'sage', label: 'Sage', type: 'linear', stops: [{ offset: '0%', color: '#DCECD8' }, { offset: '100%', color: '#8BB389' }], swatchGradient: ['#DCECD8', '#8BB389'], orbColor: '#ECFDF5', orbOpacity: 0.3 },
  { id: 'lavender', label: 'Lavender', type: 'linear', stops: [{ offset: '0%', color: '#EFEAFE' }, { offset: '100%', color: '#A992F6' }], swatchGradient: ['#EFEAFE', '#A992F6'], orbColor: '#FFFFFF', orbOpacity: 0.35 },
  { id: 'sunset', label: 'Sunset', type: 'linear', stops: [{ offset: '0%', color: '#FF9A62' }, { offset: '55%', color: '#FF6B6B' }, { offset: '100%', color: '#C84B84' }], swatchGradient: ['#FF9A62', '#FF6B6B', '#C84B84'], orbColor: '#FDE68A', orbOpacity: 0.28 },
  { id: 'ocean', label: 'Ocean', type: 'linear', stops: [{ offset: '0%', color: '#0EA5E9' }, { offset: '55%', color: '#0D9488' }, { offset: '100%', color: '#0F4C5C' }], swatchGradient: ['#0EA5E9', '#0D9488', '#0F4C5C'], orbColor: '#BAE6FD', orbOpacity: 0.26 },
  { id: 'forest', label: 'Forest', type: 'linear', stops: [{ offset: '0%', color: '#34D399' }, { offset: '55%', color: '#059669' }, { offset: '100%', color: '#064E3B' }], swatchGradient: ['#34D399', '#059669', '#064E3B'], orbColor: '#A7F3D0', orbOpacity: 0.22 },
  { id: 'dusk', label: 'Dusk', type: 'linear', stops: [{ offset: '0%', color: '#6366F1' }, { offset: '50%', color: '#4338CA' }, { offset: '100%', color: '#1E1B4B' }], swatchGradient: ['#6366F1', '#4338CA', '#1E1B4B'], orbColor: '#E0E7FF', orbOpacity: 0.22 },
  { id: 'vibrant-rainbow', label: 'Rainbow', type: 'linear', stops: [{ offset: '0%', color: '#FF4E6A' }, { offset: '18%', color: '#FF8C42' }, { offset: '36%', color: '#FFD93D' }, { offset: '54%', color: '#34D399' }, { offset: '72%', color: '#38BDF8' }, { offset: '86%', color: '#818CF8' }, { offset: '100%', color: '#E879F9' }], swatchGradient: ['#FF4E6A', '#FF8C42', '#FFD93D', '#34D399', '#38BDF8', '#818CF8', '#E879F9'], orbColor: '#FFFFFF', orbOpacity: 0.24 },
  { id: 'parchment', label: 'Parchment', type: 'radial', stops: [{ offset: '0%', color: '#FDE9B8' }, { offset: '100%', color: '#D4A55A' }], swatchGradient: ['#FDE9B8', '#D4A55A'], orbColor: '#FFFBEB', orbOpacity: 0.35 },
  { id: 'midnight', label: 'Midnight', type: 'radial', stops: [{ offset: '0%', color: '#334155' }, { offset: '100%', color: '#0F172A' }], swatchGradient: ['#334155', '#0F172A'], orbColor: '#60A5FA', orbOpacity: 0.22 },
  { id: 'violet', label: 'Violet', type: 'solid', stops: [{ offset: '0%', color: '#E9DDFF' }, { offset: '100%', color: '#E9DDFF' }], swatch: '#E9DDFF' },
  { id: 'teal', label: 'Teal', type: 'solid', stops: [{ offset: '0%', color: '#C1EADF' }, { offset: '100%', color: '#C1EADF' }], swatch: '#C1EADF' },
  { id: 'gold', label: 'Gold', type: 'solid', stops: [{ offset: '0%', color: '#F4E2B7' }, { offset: '100%', color: '#F4E2B7' }], swatch: '#F4E2B7' },
  { id: 'rose', label: 'Rose', type: 'solid', stops: [{ offset: '0%', color: '#FFDAE5' }, { offset: '100%', color: '#FFDAE5' }], swatch: '#FFDAE5' },
  { id: 'peach', label: 'Peach', type: 'solid', stops: [{ offset: '0%', color: '#FFDECC' }, { offset: '100%', color: '#FFDECC' }], swatch: '#FFDECC' },
  { id: 'cyan', label: 'Cyan', type: 'solid', stops: [{ offset: '0%', color: '#C8EDF8' }, { offset: '100%', color: '#C8EDF8' }], swatch: '#C8EDF8' },
  { id: 'plain-white', label: 'Plain White', type: 'solid', stops: [{ offset: '0%', color: '#FFFFFF' }, { offset: '100%', color: '#FFFFFF' }], swatch: '#FFFFFF' },
  { id: 'plain-gray', label: 'Plain Gray', type: 'solid', stops: [{ offset: '0%', color: '#E5E7EB' }, { offset: '100%', color: '#E5E7EB' }], swatch: '#E5E7EB' },
  { id: 'plain-sand', label: 'Plain Sand', type: 'solid', stops: [{ offset: '0%', color: '#EFE5D5' }, { offset: '100%', color: '#EFE5D5' }], swatch: '#EFE5D5' },
  { id: 'pastel-mint', label: 'Pastel Mint', type: 'solid', stops: [{ offset: '0%', color: '#D7F5EA' }, { offset: '100%', color: '#D7F5EA' }], swatch: '#D7F5EA' },
  { id: 'pastel-lilac', label: 'Pastel Lilac', type: 'solid', stops: [{ offset: '0%', color: '#EAE2FA' }, { offset: '100%', color: '#EAE2FA' }], swatch: '#EAE2FA' },
  { id: 'pastel-pink', label: 'Pastel Pink', type: 'solid', stops: [{ offset: '0%', color: '#FCE2EC' }, { offset: '100%', color: '#FCE2EC' }], swatch: '#FCE2EC' },
  { id: 'pastel-sky', label: 'Pastel Sky', type: 'solid', stops: [{ offset: '0%', color: '#DCEEFF' }, { offset: '100%', color: '#DCEEFF' }], swatch: '#DCEEFF' },
  { id: 'pastel-lemon', label: 'Pastel Lemon', type: 'solid', stops: [{ offset: '0%', color: '#FFF6CC' }, { offset: '100%', color: '#FFF6CC' }], swatch: '#FFF6CC' },
  {id:'gradient-slate',label:'Slate Gradient',type:'linear',stops:[{offset:'0%',color:'#64748B'},{offset:'100%',color:'#1E293B'}],swatchGradient:['#64748B','#1E293B'],orbColor:'#CBD5E1',orbOpacity:.18},
  { id: 'gradient-dawn', label: 'Dawn', type: 'linear', stops: [{ offset: '0%', color: '#FDE68A' }, { offset: '55%', color: '#FCA5A5' }, { offset: '100%', color: '#C4B5FD' }], swatchGradient: ['#FDE68A', '#FCA5A5', '#C4B5FD'], orbColor: '#FFFFFF', orbOpacity: 0.3 },
];

export const FACE_SHAPES: OptionMeta<FaceShapeId>[] = [
  { id: 'oval', label: 'Oval' },
  { id: 'round', label: 'Round' },
  { id: 'square', label: 'Square' },
  { id: 'heart', label: 'Heart' },
  { id: 'diamond', label: 'Soft tapered' },
  { id: 'long', label: 'Long' },
];

export const AGE_APPEARANCES: OptionMeta<AgeAppearanceId>[] = [
  { id: 'youth', label: 'Youth' },
  { id: 'adult', label: 'Adult' },
  { id: 'middle-aged', label: 'Middle-aged' },
  { id: 'senior', label: 'Senior' },
];

export const SKIN_TONES: SkinToneMeta[] = [
  { id: 'porcelain', label: 'Porcelain', swatch: '#FDE7DC', base: '#FDE7DC', shadow: '#E9C3B0', highlight: '#FFF4EE', blush: '#F4A6A0', neck: '#F1D0C0' },
  { id: 'fair-warm', label: 'Fair Warm', swatch: '#F8D8C1', base: '#F8D8C1', shadow: '#E2B495', highlight: '#FFEAD9', blush: '#EC9A8C', neck: '#EAC2A6' },
  { id: 'light-peach', label: 'Light Peach', swatch: '#F2C6A5', base: '#F2C6A5', shadow: '#D9A079', highlight: '#FBDCC2', blush: '#E48D7B', neck: '#E1B08D' },
  { id: 'light-olive', label: 'Light Olive', swatch: '#E5BC96', base: '#E5BC96', shadow: '#C6976E', highlight: '#F2D2B3', blush: '#D68A73', neck: '#D2A57E' },
  { id: 'golden-sand', label: 'Golden Sand', swatch: '#DBAC80', base: '#DBAC80', shadow: '#B98557', highlight: '#EBC39B', blush: '#CC7D64', neck: '#C79669' },
  { id: 'warm-honey', label: 'Warm Honey', swatch: '#C99365', base: '#C99365', shadow: '#A36F44', highlight: '#DCAB7E', blush: '#BC6C53', neck: '#B57F52' },
  { id: 'caramel', label: 'Caramel', swatch: '#B47B4E', base: '#B47B4E', shadow: '#8D5A33', highlight: '#CA9366', blush: '#A35A45', neck: '#9F693F' },
  { id: 'rich-amber', label: 'Rich Amber', swatch: '#935D38', base: '#935D38', shadow: '#6E4122', highlight: '#AE764F', blush: '#8E4936', neck: '#7F4D2C' },
  { id: 'deep-espresso', label: 'Deep Espresso', swatch: '#72452B', base: '#72452B', shadow: '#4F2D19', highlight: '#8E5C3E', blush: '#753B2C', neck: '#603821' },
  { id: 'midnight-cocoa', label: 'Midnight Cocoa', swatch: '#4F2F1E', base: '#4F2F1E', shadow: '#331C10', highlight: '#6B432D', blush: '#5E2E22', neck: '#412516' },
];

export const HAIRSTYLES: OptionMeta<HairstyleId>[] = [
  { id: 'none', label: 'Bald' },
  { id: 'buzz', label: 'Buzz Cut' },
  { id: 'crop', label: 'Short Crop' },
  { id: 'crew-cut', label: 'Crew Cut' },
  {id:'undercut',label:'Undercut'},
  { id: 'scholarly-swept', label: 'Scholarly Swept' },
  { id: 'wavy-mid', label: 'Wavy' },
  { id: 'side-part', label: 'Side Part' },
  { id: 'slicked-back', label: 'Slicked Back' },
  { id: 'curly-short', label: 'Curly Short' },
  { id: 'bob', label: 'Bob' },
  { id: 'shoulder-long', label: 'Shoulder Length' },
  { id: 'long-wavy', label: 'Long Flowing' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'man-bun', label: 'Man Bun' },
  { id: 'afro', label: 'Large Afro' },
  { id: 'braids', label: 'Braids' },
  { id: 'dreadlocks', label: 'Twists / Locs' },
  { id: 'sidelocks', label: 'Sidelocks' },
  { id: 'pixie', label: 'Pixie' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'mullet', label: 'Mullet' },
  { id: 'mid-fade', label: 'Mid Fade' },
  { id: 'skin-fade-pomp', label: 'Pompadour Fade' },
  { id: 'taper-fade-curls', label: 'Taper Fade Curls' },
  { id: 'textured-quiff', label: 'Textured Quiff' },
  { id: 'messy-short', label: 'Messy Short' },
  { id: 'messy-medium', label: 'Messy Medium' },
  { id: 'messy-long', label: 'Messy Long' },
  { id: 'polished-chignon', label: 'Polished Chignon' },
  { id: 'spiky-crop', label: 'Spiky Crop' },
  { id: 'widows-peak-crop', label: "Widow's Peak" },
  { id: 'side-swept-crop', label: 'Side-Swept Crop' },
  { id: 'curly-undercut', label: 'Curly Undercut' },
  { id: 'diagonal-fringe', label: 'Diagonal Fringe' },
  { id: 'wavy-quiff', label: 'Wavy Quiff' },
  { id: 'squared-pomp', label: 'Squared Pomp' },
  { id: 'forward-fringe', label: 'Forward Fringe' },
  { id: 'sleek-lob', label: 'Sleek Lob' },
  { id: 'executive-part', label: 'Executive Side Part' },
  { id: 'curtain-bangs', label: 'Curtain Bangs' },
  { id: 'shag-layers', label: 'Layered Shag' },
  { id: 'half-up-half-down', label: 'Half-Up' },
  { id: 'french-braid', label: 'French Braid / Twin Plaits' },
];

export const PEYOT_STYLES: OptionMeta<PeyotId>[] = [
  { id: 'none', label: 'No Peyot' },
  { id: 'small', label: 'Small Peyot' },
  { id: 'medium', label: 'Medium Peyot' },
  { id: 'long', label: 'Long Peyot' },
];

export const MUSTACHES: OptionMeta<MustacheId>[] = [
  { id: 'none', label: 'None' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'pencil-mustache', label: 'Pencil Mustache' },
  { id: 'chevron-mustache', label: 'Chevron Mustache' },
  { id: 'handlebar', label: 'Handlebar' },
  { id: 'horseshoe', label: 'Horseshoe' },
  { id: 'classic-mustache', label: 'Classic Mustache' },
  { id: 'parted-mustache', label: 'Parted Mustache' },
  { id: 'walrus-mustache', label: 'Walrus Mustache' },
];

export const BEARDS: OptionMeta<BeardId>[] = [
  { id: 'none', label: 'None' },
  { id: 'five-oclock-shadow', label: "5 o'clock Shadow" },
  { id: 'stubble', label: 'Stubble' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'short-beard', label: 'Short Beard' },
  { id: 'full-beard', label: 'Full Beard' },
  { id: 'lumberjack-beard', label: 'Lumberjack Beard' },
  { id: 'boxed-beard', label: 'Boxed Beard' },
  { id: 'van-dyke', label: 'Van Dyke' },
  { id: 'connected-beard', label: 'Connected Full Beard' },
  { id: 'long-beard', label: 'Long Beard' },
  { id: 'sideburns', label: 'Sideburns' },
];

export const HAIR_COLORS: HairColorMeta[] = [
  { id: 'jet-black', label: 'Jet Black', swatch: '#1F2329', base: '#1F2329', highlight: '#3A414C', shadow: '#111418' },
  { id: 'dark-espresso', label: 'Espresso', swatch: '#3B2820', base: '#3B2820', highlight: '#5A3E32', shadow: '#261813' },
  {id:'medium-brown',label:'Brown',swatch:'#5A3C2B',base:'#5A3C2B',highlight:'#886149',shadow:'#3B281D'},
  { id: 'chestnut', label: 'Chestnut', swatch: '#6B4028', base: '#6B4028', highlight: '#8F5B3B', shadow: '#4B2B1A' },
  { id: 'warm-auburn', label: 'Auburn', swatch: '#9A4329', base: '#9A4329', highlight: '#C25E3F', shadow: '#6E2D1A' },
  { id: 'natural-red', label: 'Natural Red', swatch: '#B34B24', base: '#B34B24', highlight: '#D86A3D', shadow: '#7F3216' },
  { id: 'honey-blonde', label: 'Honey', swatch: '#C99B4E', base: '#C99B4E', highlight: '#E5BD73', shadow: '#9B7332' },
  { id: 'platinum-blonde', label: 'Platinum', swatch: '#E2D6BE', base: '#E2D6BE', highlight: '#F4EDE0', shadow: '#BCAC8E' },
  { id: 'silver-gray', label: 'Silver', swatch: '#9BA3AF', base: '#9BA3AF', highlight: '#CBD1D9', shadow: '#6B7280' },
  { id: 'white', label: 'White', swatch: '#F1F5F9', base: '#F1F5F9', highlight: '#FFFFFF', shadow: '#CBD5E1' },
  { id: 'white-gray', label: 'White / Gray', swatch: '#CBD5E1', base: '#CBD5E1', highlight: '#F1F5F9', shadow: '#94A3B8' },
  { id: 'salt-and-pepper', label: 'Salt/Pepper', swatch: '#4B5563', base: '#4B5563', highlight: '#9CA3AF', shadow: '#272E38' },
  { id: 'slate-blue', label: 'Slate Blue', swatch: '#3B5878', base: '#3B5878', highlight: '#6082A8', shadow: '#253950' },
  { id: 'burgundy-plum', label: 'Burgundy', swatch: '#6B2C45', base: '#6B2C45', highlight: '#944362', shadow: '#481A2C' },
  { id: 'vibrant-red', label: 'Vibrant Red', swatch: '#DC2626', base: '#DC2626', highlight: '#F87171', shadow: '#991B1B' },
  { id: 'pink', label: 'Pink', swatch: '#EC4899', base: '#EC4899', highlight: '#F9A8D4', shadow: '#BE185D' },
  { id: 'blue', label: 'Blue', swatch: '#2563EB', base: '#2563EB', highlight: '#60A5FA', shadow: '#1D4ED8' },
  { id: 'green', label: 'Green', swatch: '#10B981', base: '#10B981', highlight: '#6EE7B7', shadow: '#047857' },
];

export const HAIR_TONE_STYLES: OptionMeta<HairToneStyleId>[] = [
  { id: 'solid', label: 'Solid', description: 'Single classic tone' },
  { id: 'ombre', label: 'Ombre', description: 'Soft gradient to tips' },
  { id: 'highlights', label: 'Highlights', description: 'Luminous dimensional streaks' },
  { id: 'split', label: 'Split', description: 'Two-tone left/right dye' },
  { id: 'salt-pepper', label: 'Salt & Pepper', description: 'Blended silver strands' },
];

export const FACIAL_HAIR: OptionMeta<FacialHairId>[] = [
  { id: 'none', label: 'None' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'mustache', label: 'Mustache' },
  { id: 'pencil-mustache', label: 'Pencil Mustache' },
  { id: 'chevron-mustache', label: 'Chevron Mustache' },
  { id: 'handlebar', label: 'Handlebar' },
  { id: 'horseshoe', label: 'Horseshoe' },
  { id: 'sideburns', label: 'Sideburns' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'short-beard', label: 'Short Beard' },
  { id: 'full-beard', label: 'Full Beard' },
  { id: 'connected-beard', label: 'Connected Full Beard' },
  { id: 'scholar-beard', label: 'Scholar Beard' },
  { id: 'long-beard', label: 'Long Beard' },
];

export const EYE_STYLES: OptionMeta<EyeStyleId>[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'almond', label: 'Almond' },
  { id: 'round', label: 'Round' },
  { id: 'narrow', label: 'Narrow' },
  { id: 'wide', label: 'Wide' },
  { id: 'upturned', label: 'Upturned' },
  { id: 'downturned', label: 'Downturned' },
  { id: 'hooded', label: 'Hooded' },
  { id: 'monolid', label: 'Monolid' },
  { id: 'deep-set', label: 'Deep-set' },
  { id: 'warm-smile', label: 'Happy' },
  { id: 'focused', label: 'Focused' },
  { id: 'wink', label: 'Wink' },
  { id: 'lash-almond', label: 'Winged Lash' },
  { id: 'doe-lashes', label: 'Doe Eyes' },
  { id: 'glam-wink', label: 'Glam Wink' },
  { id: 'fluttery', label: 'Fluttery Lashes' },
];

export const EYE_COLORS: OptionMeta<EyeColorId>[] = [
  { id: 'espresso', label: 'Espresso', swatch: '#2D1E16' },
  { id: 'dark-brown', label: 'Brown', swatch: '#523420' },
  { id: 'black', label: 'Black', swatch: '#14171C' },
  { id: 'hazel', label: 'Hazel', swatch: '#7A6438' },
  { id: 'amber', label: 'Amber', swatch: '#B3742B' },
  { id: 'sage-green', label: 'Green', swatch: '#4B7D60' },
  { id: 'ocean-blue', label: 'Blue', swatch: '#2A73A8' },
  { id: 'slate-gray', label: 'Gray', swatch: '#64748B' },
  { id: 'pure-white', label: 'Pure White', swatch: '#FFFFFF' },
  { id: 'pure-black', label: 'Pure Black', swatch: '#000000' },
];

export const EYEBROW_STYLES: OptionMeta<EyebrowStyleId>[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'soft-arch', label: 'Arched' },
  { id: 'thick', label: 'Bold' },
  { id: 'straight', label: 'Straight' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'angled', label: 'Angled' },
  { id: 'thoughtful', label: 'Thoughtful' },
  { id: 'raised', label: 'Raised' },
];

export const EYEBROW_THICKNESS: OptionMeta<EyebrowThicknessId>[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'thin', label: 'Thin' },
  { id: 'medium', label: 'Medium' },
  { id: 'thick', label: 'Thick' },
];

export const NOSE_STYLES: OptionMeta<NoseStyleId>[] = [
  { id: 'straight', label: 'Straight' },
  { id: 'small', label: 'Small' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'broad', label: 'Broad' },
  { id: 'long', label: 'Long' },
];

export const MOUTH_STYLES: OptionMeta<MouthStyleId>[] = [
  { id: 'gentle-smile', label: 'Soft Smile' },
  { id: 'warm-grin', label: 'Smile' },
  { id: 'neutral', label: 'Serious' },
  { id: 'thoughtful', label: 'Thoughtful' },
  { id: 'open-laugh', label: 'Laugh' },
  { id: 'serene', label: 'Calm' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'curious', label: 'Surprised' },
];

export const LIP_FULLNESS: OptionMeta<LipFullnessId>[] = [
  { id: 'neutral', label: 'Natural' },
  { id: 'full', label: 'Full' },
  { id: 'thin', label: 'Thin' },
];

export const LIPSTICK_COLORS: OptionMeta<LipstickColorId>[] = [
  { id: 'none', label: 'None', swatch: 'transparent' },
  { id: 'rose', label: 'Rose', swatch: '#C96A7B' },
  { id: 'red', label: 'Red', swatch: '#B8323A' },
  { id: 'berry', label: 'Berry', swatch: '#8E2B57' },
  { id: 'plum', label: 'Plum', swatch: '#6B2A52' },
  { id: 'coral', label: 'Coral', swatch: '#D96B52' },
  { id: 'nude', label: 'Nude', swatch: '#B77F6E' },
];

export const FRECKLES: OptionMeta<FrecklesId>[] = [
  { id: 'none', label: 'None' },
  { id: '6-light', label: '6 Light' },
  { id: '6-dark', label: '6 Dark' },
  { id: '12-light', label: '12 Light' },
  { id: '12-dark', label: '12 Dark' },
  { id: '18-light', label: '18 Light' },
  { id: '18-dark', label: '18 Dark' },
  { id: '24-light', label: '24 Light' },
  { id: '24-dark', label: '24 Dark' },
];

export const MOLES: OptionMeta<MoleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'left-cheek', label: 'Left Cheek' },
  { id: 'right-cheek', label: 'Right Cheek' },
  { id: 'near-lip', label: 'Near Lip' },
  { id: 'under-lip', label: 'Under Lip' },
  { id: 'upper-cheek', label: 'Upper Cheek' },
];

export const EYEWEAR: OptionMeta<EyewearId>[] = [
  { id: 'none', label: 'None' },
  { id: 'small-round', label: 'Small Round' },
  {id:'round-wire',label:'Round Wire'},
  { id: 'classic', label: 'Classic' },
  { id: 'square', label: 'Square' },
  { id: 'rectangular', label: 'Rectangular' },
  { id: 'horn-rimmed', label: 'Horn-rimmed' },
  { id: 'aviator', label: 'Aviator' },
  { id: 'cat-eye', label: 'Cat-Eye' },
  { id: 'browline', label: 'Browline' },
  { id: 'tinted-shades', label: 'Sunglasses' },
  { id:'round-shades',label:'Small Round Sunglasses' },
  { id:'square-shades',label:'Square Sunglasses' },
  { id: 'aviator-shades', label: 'Aviator Sunglasses' },
  { id: 'sport-shades', label: 'Sport Sunglasses' },
  { id: 'ski-goggles', label: 'Ski Goggles' },
];

export const EYEWEAR_COLORS: OptionMeta<EyewearColorId>[] = [
  { id: 'obsidian', label: 'Obsidian', swatch: '#1F242B' },
  { id: 'tortoise', label: 'Tortoise', swatch: '#7C4A26' },
  { id: 'gold-wire', label: 'Gold', swatch: '#C99B3B' },
  { id: 'silver-wire', label: 'Silver', swatch: '#94A3B8' },
  { id: 'drashx-blue', label: 'Blue', swatch: '#1A73E8' },
  { id: 'crimson', label: 'Crimson', swatch: '#B91C1C' },
];

export const HEADWEAR: OptionMeta<HeadwearId>[] = [
  { id: 'none', label: 'None' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'beanie-pom', label: 'Beanie (Pom)' },
  { id: 'kippah-small', label: 'Kippah (Small)' },
  { id: 'kippah-large', label: 'Kippah (Large)' },
  { id: 'flat-cap', label: 'Flat Cap' },
  { id: 'academic-cap', label: 'Graduation Cap' },
  { id: 'baseball-cap', label: 'Baseball Hat (DX)' },
  { id: 'trucker-cap-forward', label: 'Trucker (Front)' },
  { id: 'trucker-cap-sideways', label: 'Trucker (Side)' },
  { id: 'trucker-cap-backwards', label: 'Trucker (Back)' },
  { id: 'crown', label: 'Crown' },
  { id: 'tiara', label: 'Tiara' },
  { id: 'papal-mitre', label: 'Papal Mitre' },
  { id: 'fedora', label: 'Fedora' },
  { id: 'fedora-wide', label: 'Fedora (Wide)' },
  { id: 'niqab', label: 'Niqab' },
  { id: 'hijab', label: 'Hijab' },
  { id: 'nun-veil', label: 'Habit / Nun Veil' },
  { id: 'burqa', label: 'Burqa' },
  {id:'shtreimel',label:'Shtreimel'},
  {id:'kufi',label:'Kufi'},
  {id:'turban',label:'Turban'},
  {id:'headscarf',label:'Headscarf'},
  {id:'tichel',label:'Tichel'},
  {id:'biretta',label:'Biretta'},
  {id:'zucchetto',label:'Zucchetto'},
];

export const HEADWEAR_COLORS: OptionMeta<HeadwearColorId>[] = [
  { id: 'navy', label: 'Navy', swatch: '#1E3A5F' },
  { id: 'black', label: 'Black', swatch: '#1F2329' },
  { id: 'charcoal', label: 'Charcoal', swatch: '#334155' },
  { id: 'gray', label: 'Gray', swatch: '#6B7280' },
  { id: 'brown', label: 'Brown', swatch: '#6B4028' },
  { id: 'cream', label: 'Cream', swatch: '#EFE7D8' },
  { id: 'white', label: 'White', swatch: '#F8FAFC' },
  { id: 'burgundy', label: 'Burgundy', swatch: '#7C2338' },
  { id: 'sage', label: 'Sage', swatch: '#5E8068' },
  { id: 'olive', label: 'Olive', swatch: '#556B2F' },
  { id: 'royal-blue', label: 'Blue', swatch: '#1A73E8' },
  { id: 'ochre', label: 'Ochre', swatch: '#C28A2B' },
  { id: 'gold', label: 'Gold', swatch: '#C99B3B' },
  { id: 'plum', label: 'Plum', swatch: '#5B3460' },
];

export const OUTFITS: OptionMeta<OutfitId>[] = [
  { id: 'sweater', label: 'Crew Sweater' },
  { id: 'sweatshirt', label: 'Sweatshirt' },
  { id: 'robe', label: 'Robe' },
  { id: 'blazer-tshirt', label: 'Blazer with T-shirt' },
  { id: 'blazer-open-shirt', label: 'Blazer with open button-up' },
  { id: 'v-neck', label: 'V-neck T-shirt' },
  { id: 'turtleneck', label: 'Turtleneck' },
  { id: 'polo', label: 'Polo' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'suit-buttoned', label: 'Suit (Buttoned Collar)' },
  { id: 'suit-tie', label: 'Suit with Tie' },
  { id: 'casual-sports-coat', label: 'Casual Sports Coat' },
  { id: 'winter-coat', label: 'Winter Coat' },
  { id: 'jacket-vneck', label: 'Jacket + V-Neck' },
  { id: 'button-down', label: 'Button-Down' },
  {id:'button-up',label:'Button-Up'},
  { id: 'cardigan', label: 'Cardigan' },
  { id: 'tallit', label: 'Tallit (Prayer Shawl)' },
  { id: 'pastor-robe', label: 'Pastor Robe' },
  { id: 'clerical-shirt', label: 'Clerical Shirt' },
  { id: 'missionary-shirt', label: 'Missionary Shirt & Tie' },
  { id: 'thobe', label: 'Thobe' },
  { id: 'blouse', label: 'Blouse' },
  { id: 'suit-open', label: 'Suit casual' },
  { id: 'jacket', label: 'Jacket' },
  { id: 't-shirt', label: 'T-shirt' },
  { id: 'cassock', label: 'Cassock' },
  { id: 'kittel', label: 'Kittel' },
  { id: 'abaya', label: 'Abaya' },
  { id: 'burqa', label: 'Burqa' },
];

// Includes Pure White (#FFFFFF) for Primary & Secondary
export const OUTFIT_COLORS: OutfitColorMeta[] = [
  { id: 'pure-white', label: 'White', swatch:'#FFFFFF', base: '#FFFFFF', shadow: '#CBD5E1', accent: '#E2E8F0', collar: '#F1F5F9' },
  {id:'black',label:'Black',swatch:'#171717',base:'#171717',shadow:'#292929',accent:'#52525B',collar:'#A1A1AA'},
  { id: 'soft-slate', label: 'Slate', swatch: '#64748B', base: '#64748B', shadow: '#475569', accent: '#94A3B8', collar: '#FFFFFF' },
  { id: 'drashx-blue', label: 'Blue', swatch: '#1A73E8', base: '#1A73E8', shadow: '#1357B2', accent: '#60A5FA', collar: '#FFFFFF' },
  { id: 'deep-navy', label: 'Navy', swatch: '#1E3A5F', base: '#1E3A5F', shadow: '#13263F', accent: '#3B6598', collar: '#F1F5F9' },
  { id: 'forest-green', label: 'Forest', swatch: '#2F6B4F', base: '#2F6B4F', shadow: '#1F4B36', accent: '#529A78', collar: '#F7F5F0' },
  { id: 'olive', label: 'Olive', swatch: '#556B2F', base: '#556B2F', shadow: '#3E4F22', accent: '#7A9149', collar: '#FAF6F0' },
  { id: 'teal', label: 'Teal', swatch: '#0D9488', base: '#0D9488', shadow: '#0F766E', accent: '#5EEAD4', collar: '#FFFFFF' },
  { id: 'terracotta', label: 'Terracotta', swatch: '#C15B3E', base: '#C15B3E', shadow: '#94412A', accent: '#E07F62', collar: '#FAF6F0' },
  { id: 'rust', label: 'Rust', swatch: '#9A3412', base: '#9A3412', shadow: '#7C2D12', accent: '#C2410C', collar: '#FFF7ED' },
  { id: 'ochre', label: 'Ochre', swatch: '#C28A2B', base: '#C28A2B', shadow: '#9A6C1F', accent: '#DFAA4D', collar: '#FFFBEB' },
  { id: 'warm-oatmeal', label: 'Cream', swatch: '#D6C7B2', base: '#D6C7B2', shadow: '#B5A289', accent: '#EDE3D4', collar: '#FFFFFF' },
  { id: 'white', label: 'White', swatch: '#F1F5F9', base: '#F1F5F9', shadow: '#CBD5E1', accent: '#FFFFFF', collar: '#E2E8F0' },
  { id: 'burgundy', label: 'Burgundy', swatch: '#7C283C', base: '#7C283C', shadow: '#571A28', accent: '#A8425B', collar: '#FAF5F0' },
  { id: 'sage-mist', label: 'Sage', swatch: '#7FA08A', base: '#7FA08A', shadow: '#5F7F6A', accent: '#A6C2AF', collar: '#FFFFFF' },
  { id: 'lavender', label: 'Lavender', swatch: '#8B74D6', base: '#8B74D6', shadow: '#6D56B8', accent: '#B6A5EB', collar: '#FFFFFF' },
  { id: 'plum-ink', label: 'Plum', swatch: '#593769', base: '#593769', shadow: '#3E244B', accent: '#7F5693', collar: '#F5F3F7' },
  { id: 'charcoal', label: 'Charcoal', swatch: '#2C333E', base: '#2C333E', shadow: '#1A1F26', accent: '#4C5666', collar: '#F1F5F9' },
];

export const JEWELRY_COLORS: OptionMeta<JewelryColorId>[] = [
  { id: 'gold', label: 'Gold', swatch: '#D4A843' },
  { id: 'silver', label: 'Silver', swatch: '#CBD5E1' },
];

export const EXTRAS: OptionMeta<ExtraId>[] = [
  { id: 'none', label: 'None' },
  { id: 'earrings', label: 'Stud Earrings' },
  { id: 'earring-hoop', label: 'Hoop Earrings' },
  { id: 'earring-drop', label: 'Drop Earrings' },
  { id: 'gauge-medium', label: 'Medium Gauges' },
  { id: 'gauge-large', label: 'Large Gauges' },
  { id: 'necklace', label: 'Pendant Necklace' },
  { id: 'necklace-chain', label: 'Chain Necklace' },
  { id: 'necklace-cross', label: 'Cross Necklace' },
  { id: 'necklace-star-of-david', label: 'Star of David' },
  { id: 'necklace-crescent-moon', label: 'Crescent Moon' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'necktie', label: 'Necktie' },
  { id: 'necktie-red', label: 'Red Tie' },
  { id: 'necktie-black', label: 'Black Tie' },
  { id: 'necktie-white', label: 'White Tie' },
  { id: 'monocle', label: 'Monocle' },
  { id: 'shoulder-duck', label: 'Rubber Duck' },
  { id: 'party-horn', label: 'Party Horn' },
  { id: 'cigar', label: 'Cigar' },
  { id: 'halo', label: 'Halo' },
  { id: 'angel-wings', label: 'Angel Wings' },
  { id: 'demon-wings', label: 'Demon Wings' },
  { id: 'bow-tie', label: 'Bow Tie' },
  { id: 'bow-tie-red', label: 'Red Bow Tie' },
  { id: 'bow-tie-black', label: 'Black Bow Tie' },
  { id: 'bow-tie-white', label: 'White Bow Tie' },
  { id: 'earbuds', label: 'Earbuds' },
  { id: 'tallit', label: 'Tallit (Prayer Shawl)' },
  { id: 'headphones', label: 'Headphones' },
  { id: 'hearing-aid', label: 'Hearing Aids' },
  { id: 'hair-clip', label: 'Hair Clip' },
  { id: 'pins', label: 'Lapel Pin' },
  { id: 'book-badge', label: 'Book Badge' },
  { id: 'name-badge', label: 'Name Badge' },
  { id: 'eye-patch', label: 'Eye Patch' },
  { id: 'sparkles', label: 'Sparkles' },
];

export const CATEGORY_TABS: { key: CategoryKey; label: string }[] = [
  { key: 'background', label: 'Background' },
  { key: 'face', label: 'Face' },
  { key: 'hair', label: 'Hair' },
  { key: 'color', label: 'Color' },
  { key: 'facialHair', label: 'Facial Hair' },
  { key: 'eyes', label: 'Eyes' },
  { key: 'glasses', label: 'Glasses' },
  { key: 'hats', label: 'Hats' },
  { key: 'outfits', label: 'Outfits' },
  { key: 'extras', label: 'Extras' },
];

// Bare / Bald ("Everything Off") default avatar
export const WRINKLE_TYPES = [
  { id: 'none' as const, label: 'No Wrinkles' },
  { id: 'forehead' as const, label: 'Forehead Lines' },
  { id: 'crows-feet' as const, label: "Crow's Feet" },
  { id: 'smile-lines' as const, label: 'Smile Lines' },
  { id: 'full-aged' as const, label: 'Full Aged' },
];
export const WRINKLE_INTENSITIES = [
  { id: 'light' as const, label: 'Light', opacity: 0.35 },
  { id: 'medium' as const, label: 'Medium', opacity: 0.65 },
  { id: 'strong' as const, label: 'Strong', opacity: 0.95 },
];
export const AGE_STAGES = [
  {id:'no-blush' as const,label:'No Blush (Clean Skin)',blushOpacity:0},
  {id:'youth' as const,label:'Youth (Smooth & Rosy)',blushOpacity:.48},
  {id:'light-texture' as const,label:'Adult (Light Texture)',blushOpacity:.30},
  {id:'weathered' as const,label:'Middle-Aged (Weathered)',blushOpacity:.16},
  {id:'elder' as const,label:'Senior (Elder Texture)',blushOpacity:.06},
];
export const SCARS = [
  {id:'none' as const,label:'None'},
  {id:'temple' as const,label:'Temple Scar'},
  {id:'outer-cheek' as const,label:'Outer Cheek Scar'},
  {id:'jawline' as const,label:'Jawline Scar'},
  {id:'black-eye' as const,label:'Black Eye'},
  {id:'vitiligo-light' as const,label:'Vitiligo (Light)'},
  {id:'vitiligo-medium' as const,label:'Vitiligo (Medium)'},
  {id:'vitiligo-heavy' as const,label:'Vitiligo (Heavy)'},
];

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  version: AVATAR_CONFIG_VERSION,
  background: 'soft-slate',
  faceShape: 'oval',
  ageAppearance: 'adult',
  skinTone: 'light-peach',
  wrinkleType: 'none',
  wrinkleIntensity: 'medium',
  freckles: 'none',
  mole: 'none',
  scar: 'none',
  hairstyle: 'none',
  hairColor: 'dark-espresso',
  hairColorSecondary: 'warm-auburn',
  hairToneStyle: 'solid',
  peyot: 'none',
  facialHair: 'none',
  mustache: 'none',
  beard: 'none',
  facialHairColor: 'dark-espresso',
  eyes: 'classic',
  eyeColor: 'dark-brown',
  eyebrows: 'natural',
  eyebrowThickness: 'natural',
  nose: 'straight',
  mouth: 'gentle-smile',
  lipFullness: 'neutral',
  lipstickColor: 'none',
  eyewear: 'none',
  eyewearColor: 'obsidian',
  headwear: 'none',
  headwearColor: 'navy',
  headwearSecondaryColor: 'burgundy',
  outfit: 'sweater',
  outfitColor: 'soft-slate',
  outfitSecondaryColor: 'warm-oatmeal',
  jewelryColor: 'gold',
  extras: ['none'],
};

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

// Keep religious/cultural styling untouched during randomize (mirrors user's live custom-avatar.ts rule)
const EVERYDAY_OUTFITS: OutfitId[] = ['sweater', 't-shirt', 'polo', 'button-up', 'hoodie', 'blazer', 'suit-open', 'suit-buttoned', 'suit-tie', 'jacket', 'button-down', 'cardigan'];

export function createRandomAvatarConfig(rng: () => number = Math.random): AvatarConfig {
  const everydayHair = HAIRSTYLES.filter((h) => h.id !== 'sidelocks');
  const everydayHeadwear = HEADWEAR.filter((h) => ['none', 'beanie', 'cap', 'flat-cap', 'fedora'].includes(h.id));
  const everydayExtras = EXTRAS.filter((e) => ['earrings', 'earring-hoop', 'necklace', 'scarf', 'pins', 'sparkles', 'headphones'].includes(e.id));
  const chosenExtras: ExtraId[] = [];
  if (rng() > 0.35) {
    const first = pick(everydayExtras, rng).id;
    chosenExtras.push(first);
    if (rng() > 0.72) {
      const second = pick(everydayExtras, rng).id;
      if (second !== first) chosenExtras.push(second);
    }
  }
  const hairCol = pick(HAIR_COLORS, rng).id;

  return {
    version: AVATAR_CONFIG_VERSION,
    background: pick(BACKGROUNDS, rng).id,
    faceShape: pick(FACE_SHAPES, rng).id,
    ageAppearance: 'adult',
    skinTone: pick(SKIN_TONES, rng).id,
    hairstyle: pick(everydayHair, rng).id,
    hairColor: hairCol,
    hairColorSecondary: pick(HAIR_COLORS, rng).id,
    hairToneStyle: rng() > 0.65 ? pick(HAIR_TONE_STYLES, rng).id : 'solid',
    peyot: 'none',
    facialHair: 'none',
    mustache: rng() > .65 ? pick(MUSTACHES,rng).id : 'none',
    beard: rng() > .6 ? pick(BEARDS,rng).id : 'none',
    facialHairColor: hairCol,
    eyes: pick(EYE_STYLES, rng).id,
    eyeColor: pick(EYE_COLORS, rng).id,
    eyebrows: pick(EYEBROW_STYLES, rng).id,
    eyebrowThickness: 'natural',
    nose: pick(NOSE_STYLES, rng).id,
    mouth: pick(MOUTH_STYLES, rng).id,
    lipFullness: 'neutral',
    lipstickColor: 'none',
    freckles: 'none',
    mole: 'none',
    eyewear: rng() > 0.3 ? pick(EYEWEAR.filter((e) => e.id !== 'none'), rng).id : 'none',
    eyewearColor: pick(EYEWEAR_COLORS, rng).id,
    headwear: rng() > 0.55 ? pick(everydayHeadwear.filter((h) => h.id !== 'none'), rng).id : 'none',
    headwearColor: pick(HEADWEAR_COLORS, rng).id,
    outfit: pick(EVERYDAY_OUTFITS, rng),
    outfitColor: pick(OUTFIT_COLORS, rng).id,
    jewelryColor: pick(JEWELRY_COLORS, rng).id,
    extras: chosenExtras.length > 0 ? chosenExtras : ['none'],
  };
}

// Lossless alias maps for importing legacy v1/v2 live DrashX JSON recipes
const LEGACY_BG_MAP: Record<string, BackgroundId> = {
  blue: 'solid-blue',
  slate: 'soft-slate',
  cream: 'warm-cream',
  'gradient-ocean': 'ocean',
  'gradient-lavender': 'lavender',
  'gradient-sunset': 'sunset',
  'gradient-forest': 'forest',
  'gradient-slate': 'gradient-slate',
  'gradient-rainbow': 'vibrant-rainbow',
};

const LEGACY_SKIN_MAP: Record<string, SkinToneId> = {
  fair: 'fair-warm',
  'warm-light': 'light-peach',
  medium: 'golden-sand',
  olive: 'light-olive',
  tan: 'warm-honey',
  'warm-brown': 'caramel',
  deep: 'deep-espresso',
  'rich-deep': 'midnight-cocoa',
};

const LEGACY_HAIR_MAP: Record<string, HairstyleId> = {
  bald: 'none',
  short: 'crop',
  wavy: 'wavy-mid',
  curly: 'curly-short',
  long: 'long-wavy',
  'buzz-cut': 'buzz',
  locs: 'dreadlocks',
  'shoulder-length': 'shoulder-long',
  undercut:'undercut',
};

const LEGACY_HAIR_COLOR_MAP: Record<string, HairColorId> = {
  black: 'jet-black',
  espresso: 'dark-espresso',
  brown: 'medium-brown',
  auburn: 'warm-auburn',
  blond: 'honey-blonde',
  silver: 'silver-gray',
  'salt-pepper': 'salt-and-pepper',
  red: 'natural-red',
};

const TWO_TONE_PRESET_MAP: Record<string, { primary: HairColorId; secondary: HairColorId; style: HairToneStyleId }> = {
  'black-red': { primary: 'jet-black', secondary: 'vibrant-red', style: 'highlights' },
  'black-pink': { primary: 'jet-black', secondary: 'pink', style: 'highlights' },
  'black-blue': { primary: 'jet-black', secondary: 'blue', style: 'highlights' },
  'black-green': { primary: 'jet-black', secondary: 'green', style: 'highlights' },
};

const LEGACY_EYEWEAR_MAP: Record<string, EyewearId> = {
  'round-wire': 'round-wire',
  sunglasses: 'tinted-shades',
};

const LEGACY_EYE_COLOR_MAP: Record<string, EyeColorId> = {
  brown: 'dark-brown',
  green: 'sage-green',
  blue: 'ocean-blue',
  gray: 'slate-gray',
};

const LEGACY_OUTFIT_COLOR_MAP: Record<string, OutfitColorId> = {
  navy: 'deep-navy',
  cream: 'warm-oatmeal',
};

const LEGACY_HEADWEAR_COLOR_MAP: Record<string, HeadwearColorId> = {
  blue: 'royal-blue',
};

export function sanitizeAvatarConfig(input?: Partial<AvatarConfig> | Record<string, unknown> | null): AvatarConfig {
  const base: AvatarConfig = { ...DEFAULT_AVATAR_CONFIG,extras:[...DEFAULT_AVATAR_CONFIG.extras] };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const raw = {...input} as Record<string, unknown>;
  const femaleHeadwear=new Set(['burqa','niqab','hijab','tichel','nun-veil']);
  const maleHeadwear=new Set(['shtreimel','papal-mitre','kufi','biretta','zucchetto']);
  const femaleShirts=new Set(['abaya','burqa']);
  const maleShirts=new Set(['kittel','missionary-shirt','thobe','cassock']);
  const nativeHeadwear=String(raw.headwear??'none'),nativeShirt=String(raw.shirt??raw.outfit??'sweater');
  if(raw.presentation==='masculine'||raw.presentation==='feminine'){
    const male=raw.presentation==='masculine';
    base.presentation=raw.presentation;
    if((male?femaleHeadwear:maleHeadwear).has(nativeHeadwear))raw.headwear='none';
    if((male?femaleShirts:maleShirts).has(nativeShirt)){raw.shirt='button-up';raw.outfit='button-up';}
    if(!male&&['sidelocks','man-bun'].includes(String(raw.hair??raw.hairstyle))){raw.hair='short';raw.hairstyle='crop';}
  }
  const hasId = <T extends { id: string }>(list: T[], id: unknown): boolean =>
    typeof id === 'string' && list.some((item) => item.id === id);

  const bgVal = typeof raw.background === 'string' ? LEGACY_BG_MAP[raw.background] || raw.background : raw.background;
  if (hasId(BACKGROUNDS, bgVal)) base.background = bgVal as BackgroundId;

  const fsVal = raw.faceShape === 'automatic' ? 'oval' : raw.faceShape;
  if (hasId(FACE_SHAPES, fsVal)) base.faceShape = fsVal as FaceShapeId;

  if (hasId(AGE_APPEARANCES, raw.ageAppearance)) base.ageAppearance = raw.ageAppearance as AgeAppearanceId;
  if(AGE_STAGES.some(v=>v.id===raw.ageStage)) base.ageStage=raw.ageStage as NonNullable<AvatarConfig['ageStage']>;
  if(WRINKLE_TYPES.some(v=>v.id===raw.wrinkleType)) base.wrinkleType=raw.wrinkleType as NonNullable<AvatarConfig['wrinkleType']>;
  if(WRINKLE_INTENSITIES.some(v=>v.id===raw.wrinkleIntensity)) base.wrinkleIntensity=raw.wrinkleIntensity as NonNullable<AvatarConfig['wrinkleIntensity']>;
  if(SCARS.some(v=>v.id===raw.scar)) base.scar=raw.scar as NonNullable<AvatarConfig['scar']>;

  const skRaw = raw.skinTone ?? raw.skin;
  const skVal = typeof skRaw === 'string' ? LEGACY_SKIN_MAP[skRaw] || skRaw : skRaw;
  if (hasId(SKIN_TONES, skVal)) base.skinTone = skVal as SkinToneId;

  const hRaw = raw.hairstyle ?? raw.hair;
  const hVal = typeof hRaw === 'string' ? LEGACY_HAIR_MAP[hRaw] || hRaw : hRaw;
  if (hasId(HAIRSTYLES, hVal)) base.hairstyle = hVal as HairstyleId;

  const hcRaw = raw.hairColor;
  if (typeof hcRaw === 'string' && TWO_TONE_PRESET_MAP[hcRaw]) {
    base.hairColor = TWO_TONE_PRESET_MAP[hcRaw].primary;
    base.hairColorSecondary = TWO_TONE_PRESET_MAP[hcRaw].secondary;
    base.hairToneStyle = TWO_TONE_PRESET_MAP[hcRaw].style;
  } else {
    const hcVal = typeof hcRaw === 'string' ? LEGACY_HAIR_COLOR_MAP[hcRaw] || hcRaw : hcRaw;
    if (hasId(HAIR_COLORS, hcVal)) base.hairColor = hcVal as HairColorId;
  }

  const hc2Val = typeof raw.hairColorSecondary === 'string' ? LEGACY_HAIR_COLOR_MAP[raw.hairColorSecondary] || raw.hairColorSecondary : raw.hairColorSecondary;
  if (hasId(HAIR_COLORS, hc2Val)) base.hairColorSecondary = hc2Val as HairColorId;

  if (hasId(HAIR_TONE_STYLES, raw.hairToneStyle)) base.hairToneStyle = raw.hairToneStyle as HairToneStyleId;
  const pyVal = raw.presentation==='feminine'?'none':raw.peyot === 'short' ? 'small' : raw.peyot;
  if (hasId(PEYOT_STYLES, pyVal)) base.peyot = pyVal as PeyotId;

  if (hasId(MUSTACHES, raw.mustache)) base.mustache = raw.mustache as MustacheId;
  if (hasId(BEARDS, raw.beard)) base.beard = raw.beard as BeardId;
  if (hasId(FACIAL_HAIR, raw.facialHair)) {
    base.facialHair = raw.facialHair as FacialHairId;
    if (!raw.mustache && !raw.beard) {
      const legacy = raw.facialHair as string;
      if (legacy === 'mustache') { base.mustache = 'classic-mustache'; base.beard = 'none'; }
      else if (legacy === 'pencil-mustache' || legacy === 'chevron-mustache' || legacy === 'handlebar' || legacy === 'horseshoe') { base.mustache = legacy as MustacheId; base.beard = 'none'; }
      else if (legacy === 'stubble') { base.mustache = 'stubble'; base.beard = 'stubble'; }
      else if (legacy === 'goatee' || legacy === 'short-beard' || legacy === 'full-beard' || legacy === 'connected-beard' || legacy === 'long-beard' || legacy === 'sideburns' || legacy === 'horseshoe') {
        base.beard = legacy as BeardId;
        base.mustache = (legacy === 'short-beard' || legacy === 'full-beard' || legacy === 'connected-beard' || legacy === 'long-beard' || legacy === 'goatee') ? 'classic-mustache' : 'none';
      } else if (legacy === 'scholar-beard') {
        base.beard = 'long-beard';
        base.mustache = 'classic-mustache';
      }
    }
  }
  const fhcVal = typeof raw.facialHairColor === 'string' ? LEGACY_HAIR_COLOR_MAP[raw.facialHairColor] || raw.facialHairColor : raw.facialHairColor;
  if (hasId(HAIR_COLORS, fhcVal)) base.facialHairColor = fhcVal as HairColorId;
  else base.facialHairColor = base.hairColor;

  const eVal = raw.eyes === 'happy' ? 'warm-smile' : raw.eyes;
  if (hasId(EYE_STYLES, eVal)) base.eyes = eVal as EyeStyleId;

  const ecVal = typeof raw.eyeColor === 'string' ? LEGACY_EYE_COLOR_MAP[raw.eyeColor] || raw.eyeColor : raw.eyeColor;
  if (hasId(EYE_COLORS, ecVal)) base.eyeColor = ecVal as EyeColorId;
  if(raw.eyeSpacing==='close'||raw.eyeSpacing==='normal'||raw.eyeSpacing==='wide')base.eyeSpacing=raw.eyeSpacing;
  if(raw.earSize==='small'||raw.earSize==='medium'||raw.earSize==='large')base.earSize=raw.earSize;
  if(raw.earShape==='oval'||raw.earShape==='round'||raw.earShape==='pointed')base.earShape=raw.earShape;

  const ebRaw = raw.eyebrows ?? raw.eyebrowShape;
  const ebMap: Record<string, EyebrowStyleId> = { arched: 'soft-arch' };
  const ebVal = typeof ebRaw === 'string' ? ebMap[ebRaw] || ebRaw : ebRaw;
  if (hasId(EYEBROW_STYLES, ebVal)) base.eyebrows = ebVal as EyebrowStyleId;
  if (hasId(EYEBROW_THICKNESS, raw.eyebrowThickness)) base.eyebrowThickness = raw.eyebrowThickness as EyebrowThicknessId;

  if (hasId(NOSE_STYLES, raw.nose)) base.nose = raw.nose as NoseStyleId;

  const mRaw = raw.expression && raw.expression !== 'automatic' ? raw.expression : raw.mouth;
  const mMap: Record<string, MouthStyleId> = { 'soft-smile': 'gentle-smile', smile: 'gentle-smile', 'open-smile':'warm-grin','straight-face':'neutral', calm: 'serene', serious: 'neutral', surprised: 'curious' };
  const mVal = typeof mRaw === 'string' ? mMap[mRaw] || mRaw : mRaw;
  if (hasId(MOUTH_STYLES, mVal)) base.mouth = mVal as MouthStyleId;

  const lipFullness=raw.lipFullness??(raw.mouth==='full'||raw.mouth==='thin'?raw.mouth:'neutral');
  if (hasId(LIP_FULLNESS, lipFullness)) base.lipFullness = lipFullness as LipFullnessId;
  if (raw.lipstick === 'none') base.lipstickColor = 'none';
  else if (hasId(LIPSTICK_COLORS, raw.lipstickColor) && raw.lipstick !== 'none') base.lipstickColor = raw.lipstickColor as LipstickColorId;

  const frMap: Record<string, FrecklesId> = { light: '6-light', medium:'12-light',heavy:'24-dark', many: '12-dark' };
  const frVal = typeof raw.freckles === 'string' ? frMap[raw.freckles] || raw.freckles : raw.freckles;
  if (hasId(FRECKLES, frVal)) base.freckles = frVal as FrecklesId;
  if (hasId(MOLES, raw.mole)) base.mole = raw.mole as MoleId;

  const ewRaw = raw.eyewear ?? raw.glasses;
  const ewVal = typeof ewRaw === 'string' ? LEGACY_EYEWEAR_MAP[ewRaw] || ewRaw : ewRaw;
  if (hasId(EYEWEAR, ewVal)) base.eyewear = ewVal as EyewearId;
  if (hasId(EYEWEAR_COLORS, raw.eyewearColor)) base.eyewearColor = raw.eyewearColor as EyewearColorId;

  const headwear = raw.headwear === 'kippah' ? 'kippah-small' : raw.headwear === 'cap' ? 'trucker-cap-forward' : raw.headwear;
  if (hasId(HEADWEAR, headwear)) base.headwear = headwear as HeadwearId;
  if (hasId(HEADWEAR_COLORS, raw.headwearSecondaryColor)) base.headwearSecondaryColor = raw.headwearSecondaryColor as HeadwearColorId;
  const secondary = typeof raw.headwearSecondaryColor==='string'?LEGACY_HEADWEAR_COLOR_MAP[raw.headwearSecondaryColor]||raw.headwearSecondaryColor:raw.headwearSecondaryColor;
  if(hasId(HEADWEAR_COLORS,secondary))base.headwearSecondaryColor=secondary as HeadwearColorId;
  const hwcVal = typeof raw.headwearColor === 'string' ? LEGACY_HEADWEAR_COLOR_MAP[raw.headwearColor] || raw.headwearColor : raw.headwearColor;
  if (hasId(HEADWEAR_COLORS, hwcVal)) base.headwearColor = hwcVal as HeadwearColorId;

  const oRaw = raw.outfit ?? raw.shirt;
  const legacySuitTie = oRaw === 'suit-tie';
  // Native formal suit recipe uses the old ID but no automatic tie.
  const automaticTie=legacySuitTie&&raw.shirt===undefined;
  if (legacySuitTie) base.outfit = 'suit-buttoned';
  else if (hasId(OUTFITS, oRaw)) base.outfit = oRaw as OutfitId;
  const ocRaw = raw.outfitColor ?? raw.shirtColor;
  const ocVal = typeof ocRaw === 'string' ? LEGACY_OUTFIT_COLOR_MAP[ocRaw] || ocRaw : ocRaw;
  if (hasId(OUTFIT_COLORS, ocVal)) base.outfitColor = ocVal as OutfitColorId;
  const oc2Raw = raw.outfitSecondaryColor ?? raw.shirtSecondaryColor;
  const oc2Val=typeof oc2Raw==='string'?LEGACY_OUTFIT_COLOR_MAP[oc2Raw]||oc2Raw:oc2Raw;
  if (hasId(OUTFIT_COLORS, oc2Val)) base.outfitSecondaryColor = oc2Val as OutfitColorId;

  if (hasId(JEWELRY_COLORS, raw.jewelryColor)) base.jewelryColor = raw.jewelryColor as JewelryColorId;

  if (Array.isArray(raw.extras)) {
    const valid = raw.extras.filter((id) => hasId(EXTRAS, id) && id !== 'none') as ExtraId[];
    if (automaticTie && !valid.includes('necktie')) valid.push('necktie');
    base.extras = valid.length > 0 ? Array.from(new Set(valid)) : ['none'];
  } else if (automaticTie) {
    base.extras = ['necktie'];
  } else {
    // Convert legacy single/slotted accessory fields into extras array
    const collected: ExtraId[] = [];
    if (raw.earrings === 'stud') collected.push('earrings');
    else if (raw.earrings === 'hoop') collected.push('earring-hoop');
    else if (raw.earrings === 'drop') collected.push('earring-drop');
    else if (raw.earrings === 'gauge-medium' || raw.earrings === 'gauge-large') collected.push(raw.earrings);
    if (raw.necklace === 'pendant') collected.push('necklace');
    else if (raw.necklace === 'chain') collected.push('necklace-chain');
    else if (raw.necklace === 'cross') collected.push('necklace-cross');
    else if (raw.necklace === 'star-of-david') collected.push('necklace-star-of-david');
    else if (raw.necklace === 'crescent-moon') collected.push('necklace-crescent-moon');
    if (raw.audio === 'headphones' || raw.accessory === 'headphones') collected.push('headphones');
    if (raw.audio === 'hearing-aid' || raw.accessory === 'hearing-aid') collected.push('hearing-aid');
    if (raw.neckwear === 'scarf' || raw.accessory === 'scarf') collected.push('scarf');
    if (raw.neckwear === 'necktie' || raw.accessory === 'necktie') collected.push('necktie');
    if (raw.neckwear === 'bow-tie' || raw.accessory === 'bow-tie') collected.push('bow-tie');
    if (raw.badge === 'name-badge' || raw.accessory === 'name-badge') collected.push('name-badge');
    if (raw.hairAccessory === 'hair-clip' || raw.accessory === 'hair-clip') collected.push('hair-clip');
    if (collected.length > 0) base.extras = Array.from(new Set(collected));
  }
  if(raw.presentation==='feminine'){base.mustache='none';base.beard='none';base.facialHair='none';base.peyot='none';}
  if(raw.presentation==='masculine')base.lipstickColor='none';
  // Match native accessory restrictions; prevent visible neckties beneath full wraps or clerical collars.
  const wrap=['burqa','niqab','hijab','headscarf','nun-veil'].includes(base.headwear)||base.outfit==='burqa';
  if(base.outfit==='burqa'){base.headwear='burqa';base.headwearColor=base.outfitColor==='black'?'black':base.headwearColor;}
  const ties=['necktie','necktie-red','necktie-black','necktie-white','bow-tie','bow-tie-red','bow-tie-black','bow-tie-white'];
  if(wrap)base.extras=base.extras.filter(v=>v!=='scarf'&&!ties.includes(v));
  else if(['clerical-shirt','cassock'].includes(base.outfit))base.extras=base.extras.filter(v=>!ties.includes(v));
  if(base.hairstyle==='none'||wrap)base.extras=base.extras.filter(v=>v!=='hair-clip');
  if(!base.extras.length)base.extras=['none'];
  return base;
}

export function getCatalogSummary() {
  return {
    backgrounds: BACKGROUNDS.length,
    faceShapes: FACE_SHAPES.length,
    ageAppearances: AGE_APPEARANCES.length,
    skinTones: SKIN_TONES.length,
    hairstyles: HAIRSTYLES.length,
    peyot: PEYOT_STYLES.length,
    hairColors: HAIR_COLORS.length,
    hairToneStyles: HAIR_TONE_STYLES.length,
    facialHair: FACIAL_HAIR.length,
    eyes: EYE_STYLES.length,
    eyeColors: EYE_COLORS.length,
    eyebrows: EYEBROW_STYLES.length,
    eyebrowThickness: EYEBROW_THICKNESS.length,
    noses: NOSE_STYLES.length,
    mouths: MOUTH_STYLES.length,
    lipFullness: LIP_FULLNESS.length,
    lipstickColors: LIPSTICK_COLORS.length,
    freckles: FRECKLES.length,
    moles: MOLES.length,
    eyewear: EYEWEAR.length,
    eyewearColors: EYEWEAR_COLORS.length,
    headwear: HEADWEAR.length,
    headwearColors: HEADWEAR_COLORS.length,
    outfits: OUTFITS.length,
    outfitColors: OUTFIT_COLORS.length,
    jewelryColors: JEWELRY_COLORS.length,
    extras: EXTRAS.length,
  };
}
