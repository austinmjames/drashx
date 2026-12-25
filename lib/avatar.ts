import { hairColors, hueNames, skins } from "./site-palette";

/** Everything a person can choose. Styling only: nothing here asks or says who someone is, and every part fits both faces.
 * Add new values at the END of a list: `avatarCode` stores positions. */
/** Slider positions. Sizes start in the middle. */
const steps = ["0", "1", "2", "3", "4", "5", "6"] as const;
const colors = [...hueNames, "white"] as const;
export const avatarOptions = {
  face: ["broad", "slim"],
  skin: Object.keys(skins) as (keyof typeof skins)[],
  marks: ["none", "freckles", "dimples", "mole"],
  age: steps,
  blush: steps,
  noseSize: steps,
  hair: ["none", "buzz", "short-crop", "side-part", "quiff", "swept", "tousled", "messy-short", "curly-fade", "curly", "wavy", "messy-medium", "surfer", "pixie", "curtain-bob", "wavy-bob", "messy-bob", "long", "messy-long", "long-waves", "messy-waves", "curly-shoulder", "man-bun", "messy-bun", "puffs", "braid", "chignon", "updo"],
  hairColor: Object.keys(hairColors) as (keyof typeof hairColors)[],
  beard: ["none", "stubble", "goatee", "trimmed", "boxed", "jawline", "full", "bushy", "long"],
  mustache: ["none", "stubble", "classic", "chevron", "full", "parted", "pencil", "horseshoe"],
  sidelocks: ["none", "slim", "small", "medium", "long"],
  brows: ["natural", "straight", "arched", "soft"],
  browHeight: steps,
  eyes: ["open", "lashes", "wink"],
  eyeSize: steps,
  mouth: ["smile", "gentle", "grin", "calm", "big-laugh", "surprised", "straight", "smirk", "kiss"],
  mouthSize: steps,
  glasses: ["none", "round", "tortoiseshell", "red", "rectangular", "aviator", "sport", "goggles"],
  hat: ["none", "kippah", "knit-kippah", "kufi", "knit-kufi", "turban", "tichel", "hijab", "veil", "fedora", "flat-cap", "beanie", "cap", "cap-backwards", "cap-sideways", "crown", "tiara"],
  hatColor: colors,
  outfit: ["sweater", "turtleneck", "hoodie", "cardigan", "shirt-and-tie", "blazer", "suit", "denim", "utility-jacket", "zip-jacket", "winter-coat", "plain", "thobe", "clerical", "tallit"],
  outfitColor: colors,
  necklace: ["none", "silver-star", "gold-star", "silver-cross", "gold-cross", "silver-crescent", "gold-crescent"],
  ears: ["none", "studs", "hoops", "drops", "earbuds", "headphones"],
  extra: ["none", "bow-tie", "rose", "elder-tag", "sister-tag", "monocle", "halo", "angel-wings", "demon-wings", "rubber-duck", "party-horn", "cigar"],
  background: hueNames,
} as const;
export type AvatarField = keyof typeof avatarOptions;
export type Avatar = { [K in AvatarField]: (typeof avatarOptions)[K][number] };
export const avatarFields = Object.keys(avatarOptions) as AvatarField[];

/** Where the builder starts. */
export const startingAvatar: Avatar = {
  face: "broad", skin: "warm", marks: "none", age: "0", blush: "3", noseSize: "3", hair: "tousled", hairColor: "brown", beard: "none", mustache: "none", sidelocks: "none", brows: "natural", browHeight: "3", eyes: "open", eyeSize: "3", mouth: "gentle", mouthSize: "3",
  glasses: "none", hat: "none", hatColor: "ink", outfit: "sweater", outfitColor: "blue", necklace: "none", ears: "none", extra: "none", background: "gray",
};

/** Exactly the known fields with known values, or nothing. Anything else shows the plain default. */
export function parseAvatar(value: unknown): Avatar | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  if (Object.keys(source).length !== avatarFields.length) return null;
  for (const field of avatarFields) if (!(avatarOptions[field] as readonly unknown[]).includes(source[field])) return null;
  return Object.fromEntries(avatarFields.map(field => [field, source[field]])) as Avatar;
}

/** The look as a short code for its image address: one character per field. It holds nothing about the person.
 * Raise the version when the artwork changes, because browsers keep each address for a year. */
const digits = "0123456789abcdefghijklmnopqrstuvwxyz", version = "1";
export const avatarCode = (avatar: Avatar) => version + avatarFields.map(field => digits[(avatarOptions[field] as readonly string[]).indexOf(avatar[field])]).join("");
export function readAvatarCode(code: string): Avatar | null {
  if (code.length !== avatarFields.length + 1 || code[0] !== version) return null;
  return parseAvatar(Object.fromEntries(avatarFields.map((field, index) => [field, avatarOptions[field][digits.indexOf(code[index + 1])]])));
}
export const avatarSrc = (avatar: Avatar) => `/avatars/${avatarCode(avatar)}.svg`;

/** The owner's avatar as every shell shows it. Not shown until it is public in both places. */
export function ownerAvatar(row: { avatar_style?: unknown; show_avatar_public?: unknown; show_avatar_project?: unknown } | null | undefined): Avatar | null {
  return row?.show_avatar_public === true && row.show_avatar_project === true ? parseAvatar(row.avatar_style) : null;
}

/** Wraps cover the hair and ears. */
export const hatCovers = (hat: Avatar["hat"]) => ["turban", "tichel", "hijab", "veil"].includes(hat);

/** A new look that keeps what the person decides for themselves: skin, face, age, and anything religious. */
export function shuffleAvatar(current: Avatar, random: () => number = Math.random): Avatar {
  const own = ["thobe", "clerical", "tallit"], plainHats = ["none", "fedora", "flat-cap", "beanie", "cap", "cap-backwards", "cap-sideways"], extras = ["none", "bow-tie", "rose"];
  const pick = <K extends AvatarField>(field: K, usuallyFirst = 0, from: readonly string[] = avatarOptions[field]) =>
    (random() < usuallyFirst ? from[0] : from[Math.floor(random() * from.length)]) as Avatar[K];
  const beard = current.beard !== "none" || current.mustache !== "none";
  return {
    ...current, marks: pick("marks", .7), hair: pick("hair"), hairColor: pick("hairColor"), brows: pick("brows"), browHeight: pick("browHeight"), eyes: pick("eyes", .6), eyeSize: pick("eyeSize"), mouth: pick("mouth"), mouthSize: pick("mouthSize"), noseSize: pick("noseSize"), blush: pick("blush"),
    beard: beard ? pick("beard") : "none", mustache: beard ? pick("mustache") : "none", glasses: pick("glasses", .5),
    hat: plainHats.includes(current.hat) ? pick("hat", .7, plainHats) : current.hat, hatColor: pick("hatColor"),
    outfit: own.includes(current.outfit) ? current.outfit : pick("outfit", 0, avatarOptions.outfit.filter(value => !own.includes(value))), outfitColor: pick("outfitColor"),
    ears: pick("ears", .7), extra: extras.includes(current.extra) ? pick("extra", .8, extras) : current.extra, background: pick("background"),
  };
}
