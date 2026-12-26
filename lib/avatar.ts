import { clothColors, hairColors, hueNames, lipColors, skins } from "./site-palette";

/** Everything a person can choose. Styling only: nothing here asks or says who someone is, and every part fits both faces.
 * Add new values at the END of a list: `avatarCode` stores positions. */
/** Slider positions. Sizes start in the middle. */
const steps = ["0", "1", "2", "3", "4", "5", "6"] as const;
const colors = Object.keys(clothColors) as (keyof typeof clothColors)[], hairs = Object.keys(hairColors) as (keyof typeof hairColors)[];
export const avatarOptions = {
  face: ["broad", "slim"],
  skin: Object.keys(skins) as (keyof typeof skins)[],
  marks: ["none", "freckles", "dimples", "mole"],
  age: steps,
  blush: steps,
  noseSize: steps,
  hair: ["none", "buzz", "short-crop", "side-part", "quiff", "swept", "tousled", "messy-short", "curly-fade", "curly", "wavy", "messy-medium", "surfer", "pixie", "curtain-bob", "wavy-bob", "messy-bob", "long", "messy-long", "long-waves", "messy-waves", "curly-shoulder", "man-bun", "messy-bun", "puffs", "braid", "chignon", "updo"],
  hairColor: hairs,
  sidelocks: ["none", "slim", "small", "medium", "long"],
  beard: ["none", "shadow", "goatee", "chin-strap", "trimmed", "gruff", "boxed", "full", "bushy", "long", "scruffy"],
  mustache: ["none", "classic", "chevron", "walrus", "horseshoe", "parted", "pencil", "thick", "thin", "scruffy", "handlebar"],
  beardColor: hairs,
  brows: ["natural", "straight", "arched", "soft"],
  browHeight: steps,
  eyes: ["open", "lashes", "round", "almond", "almond-lashes", "wide", "sparkle", "side-glance", "sleepy", "happy", "closed", "wink"],
  eyeSize: steps,
  mouth: ["smile", "gentle", "grin", "calm", "big-laugh", "surprised", "straight", "smirk", "kiss", "full-lips"],
  mouthSize: steps,
  lipColor: Object.keys(lipColors) as (keyof typeof lipColors)[],
  glasses: ["none", "round", "rectangular", "browline", "cat-eye", "aviator", "sport", "goggles"],
  glassesColor: colors,
  glassesSecond: colors,
  hat: ["none", "kippah", "knit-kippah", "kufi", "knit-kufi", "turban", "tichel", "long-tichel", "hijab", "veil", "fedora", "flat-cap", "beanie", "cap", "cap-backwards", "cap-sideways", "crown", "tiara"],
  hatColor: colors,
  hatSecond: colors,
  outfit: ["sweater", "striped", "turtleneck", "vest", "hoodie", "cardigan", "shirt-and-tie", "blazer", "suit", "denim", "utility-jacket", "zip-jacket", "winter-coat", "plain", "thobe", "clerical", "tallit", "open-jacket"],
  outfitColor: colors,
  outfitSecond: colors,
  necklace: ["none", "silver-star", "gold-star", "silver-cross", "gold-cross", "silver-crescent", "gold-crescent"],
  ears: ["none", "studs", "hoops", "drops", "earbuds", "headphones"],
  extra: ["none", "bow-tie", "rose", "name-tag", "monocle", "glow", "angel-wings", "demon-wings", "rubber-duck", "party-horn", "cigar", "black-name-tag"],
  background: hueNames,
} as const;
export type AvatarField = keyof typeof avatarOptions;
export type Avatar = { [K in AvatarField]: (typeof avatarOptions)[K][number] };
export const avatarFields = Object.keys(avatarOptions) as AvatarField[];

/** The stored catalog is append-only: old wing recipes and SVG codes still
 * decode, but neither wing is a new choice in either avatar builder. */
export const selectableAvatarExtras: readonly Avatar["extra"][] =
  avatarOptions.extra.filter(value => value !== "angel-wings" && value !== "demon-wings");

/** Where the builder starts. */
export const startingAvatar: Avatar = {
  face: "broad", skin: "warm", marks: "none", age: "0", blush: "3", noseSize: "3", hair: "tousled", hairColor: "brown", sidelocks: "none", beard: "none", mustache: "none", beardColor: "brown", brows: "natural", browHeight: "3", eyes: "open", eyeSize: "3", mouth: "gentle", mouthSize: "3", lipColor: "none",
  glasses: "none", glassesColor: "ink", glassesSecond: "ink", hat: "none", hatColor: "ink", hatSecond: "gray", outfit: "sweater", outfitColor: "blue", outfitSecond: "white", necklace: "none", ears: "none", extra: "none", background: "gray",
};

/** A saved look, or nothing if it is not one. A choice this version does not have goes back to where the builder starts,
 * so an older avatar keeps the rest of its look. */
export function parseAvatar(value: unknown): Avatar | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>, known = (field: AvatarField) => (avatarOptions[field] as readonly unknown[]).includes(source[field]);
  if (!known("face") || !known("skin")) return null;
  return Object.fromEntries(avatarFields.map(field => [field, known(field) ? source[field] : startingAvatar[field]])) as Avatar;
}

/** The look as a short code for its image address: one character per field. It holds nothing about the person.
 * Raise the version when the artwork changes, because browsers keep each address for a year. */
const digits = "0123456789abcdefghijklmnopqrstuvwxyz", version = "3";
export const avatarCode = (avatar: Avatar) => version + avatarFields.map(field => digits[(avatarOptions[field] as readonly string[]).indexOf(avatar[field])]).join("");
export function readAvatarCode(code: string): Avatar | null {
  if (code.length !== avatarFields.length + 1 || code[0] !== version) return null;
  const entries = avatarFields.map((field, index) => [field, avatarOptions[field][digits.indexOf(code[index + 1])]]);
  return entries.every(([, value]) => value !== undefined) ? Object.fromEntries(entries) as Avatar : null;
}
/** Navigation uses a flat head-only portrait. The versioned suffix leaves both regular and legacy immutable image URLs intact. */
export const avatarSrc = (avatar: Avatar, variant: "default" | "navigation" = "default") => `/avatars/${avatarCode(avatar)}${variant === "navigation" ? "-nav2" : ""}.svg`;

/** The owner's avatar as every shell shows it. */
export const ownerAvatar = (row: { avatar_look?: unknown } | null | undefined): Avatar | null => parseAvatar(row?.avatar_look);

/** Wraps cover the hair, and some the ears too. */
export const hatCovers = (hat: Avatar["hat"]) => ["turban", "tichel", "long-tichel", "hijab", "veil"].includes(hat);
export const hatCoversEars = (hat: Avatar["hat"]) => ["hijab", "veil"].includes(hat);

/** A new look that keeps what the person decides for themselves: skin, face, age, and anything religious. */
export function shuffleAvatar(current: Avatar, random: () => number = Math.random): Avatar {
  const own = ["thobe", "clerical", "tallit"], plainHats = ["none", "fedora", "flat-cap", "beanie", "cap", "cap-backwards", "cap-sideways"], extras = ["none", "bow-tie", "rose"];
  const canKeepExtra = selectableAvatarExtras.includes(current.extra);
  const pick = <K extends AvatarField>(field: K, usuallyFirst = 0, from: readonly string[] = avatarOptions[field]) =>
    (random() < usuallyFirst ? from[0] : from[Math.floor(random() * from.length)]) as Avatar[K];
  const beard = current.beard !== "none" || current.mustache !== "none";
  return {
    ...current, marks: pick("marks", .7), hair: pick("hair"), hairColor: pick("hairColor"), brows: pick("brows"), browHeight: pick("browHeight"), eyes: pick("eyes", .6), eyeSize: pick("eyeSize"), mouth: pick("mouth"), mouthSize: pick("mouthSize"), noseSize: pick("noseSize"), blush: pick("blush"),
    beard: beard ? pick("beard") : "none", mustache: beard ? pick("mustache") : "none", beardColor: pick("beardColor"), glasses: pick("glasses", .5), glassesColor: pick("glassesColor"), glassesSecond: pick("glassesSecond"),
    hat: plainHats.includes(current.hat) ? pick("hat", .7, plainHats) : current.hat, hatColor: pick("hatColor"), hatSecond: pick("hatSecond"),
    outfit: own.includes(current.outfit) ? current.outfit : pick("outfit", 0, avatarOptions.outfit.filter(value => !own.includes(value))), outfitColor: pick("outfitColor"), outfitSecond: pick("outfitSecond"),
    ears: pick("ears", .7), extra: !canKeepExtra || extras.includes(current.extra) ? pick("extra", .8, extras) : current.extra, background: pick("background"),
  };
}
