import { hairColors, hueNames, skins } from "./site-palette";

/** Everything a person can choose. Styling only: nothing here says who someone is. */
const colors = [...hueNames, "white"] as const;
export const avatarOptions = {
  face: ["oval", "round", "square", "heart", "long"],
  skin: Object.keys(skins) as (keyof typeof skins)[],
  hair: ["none", "buzz", "sides", "short", "side-part", "swept", "quiff", "spiky", "fringe", "waves", "curls", "coils", "afro", "pixie", "bob", "wavy-bob", "straight", "long-waves", "long-curls", "bun", "top-knot", "ponytail", "braids", "locs"],
  hairColor: Object.keys(hairColors) as (keyof typeof hairColors)[],
  sidelocks: ["none", "short", "curled", "long"],
  brows: ["soft", "flat", "arched", "thick", "none"],
  eyes: ["dots", "round", "almond", "smiling", "sleepy", "lashes"],
  nose: ["soft", "button", "straight", "wide", "none"],
  mouth: ["smile", "grin", "calm", "smirk", "open", "full"],
  beard: ["none", "stubble", "mustache", "goatee", "short", "full", "long"],
  marks: ["none", "freckles", "blush", "mole", "lines"],
  glasses: ["none", "round", "square", "half", "cat-eye", "shades"],
  hat: ["none", "kippah", "brimmed", "shtreimel", "kufi", "turban", "headscarf", "wrap", "hijab", "niqab", "veil", "skullcap", "cap", "beanie", "beret"],
  hatColor: colors,
  outfit: ["tee", "crew", "v-neck", "collar", "polo", "hoodie", "turtleneck", "blazer", "suit", "bow-tie", "clerical", "robe", "prayer-shawl", "dress"],
  outfitColor: colors,
  ears: ["none", "studs", "hoops", "drops", "hearing-aid", "headphones"],
  background: hueNames,
} as const;
export type AvatarField = keyof typeof avatarOptions;
export type Avatar = { [K in AvatarField]: (typeof avatarOptions)[K][number] };
export const avatarFields = Object.keys(avatarOptions) as AvatarField[];

/** Where the builder starts. */
export const startingAvatar: Avatar = {
  face: "oval", skin: "warm", hair: "short", hairColor: "brown", sidelocks: "none", brows: "soft", eyes: "dots", nose: "soft", mouth: "smile", beard: "none", marks: "none",
  glasses: "none", hat: "none", hatColor: "ink", outfit: "crew", outfitColor: "blue", ears: "none", background: "gray",
};

/** Exactly the known fields with known values, or nothing. Anything else shows the plain default. */
export function parseAvatar(value: unknown): Avatar | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  if (Object.keys(source).length !== avatarFields.length) return null;
  for (const field of avatarFields) if (!(avatarOptions[field] as readonly unknown[]).includes(source[field])) return null;
  return Object.fromEntries(avatarFields.map(field => [field, source[field]])) as Avatar;
}

/** The owner's avatar as every shell shows it. Not shown until it is public in both places. */
export function ownerAvatar(row: { avatar_style?: unknown; show_avatar_public?: unknown; show_avatar_project?: unknown } | null | undefined): Avatar | null {
  return row?.show_avatar_public === true && row.show_avatar_project === true ? parseAvatar(row.avatar_style) : null;
}

/** Head coverings and hats that hide the hair, and those that hide the ears too. */
export const hatHidesHair = (hat: Avatar["hat"]) => !["none", "kippah", "skullcap"].includes(hat);
export const hatHidesEars = (hat: Avatar["hat"]) => ["hijab", "niqab", "veil", "headscarf"].includes(hat);

/** A new look that keeps what the person decides for themselves: skin, head covering, sidelocks and religious clothing. */
export function shuffleAvatar(current: Avatar, random: () => number = Math.random): Avatar {
  const pick = <K extends AvatarField>(field: K, usuallyFirst = 0): Avatar[K] => {
    const values = avatarOptions[field] as readonly Avatar[K][];
    return random() < usuallyFirst ? values[0] : values[Math.floor(random() * values.length)];
  };
  const own = ["clerical", "robe", "prayer-shawl"], outfits = avatarOptions.outfit.filter(value => !own.includes(value));
  return {
    ...current, face: pick("face"), hair: pick("hair"), hairColor: pick("hairColor"), brows: pick("brows"), eyes: pick("eyes"), nose: pick("nose"), mouth: pick("mouth"),
    beard: pick("beard", .6), marks: pick("marks", .7), glasses: pick("glasses", .6), ears: pick("ears", .7), hatColor: pick("hatColor"),
    outfit: own.includes(current.outfit) ? current.outfit : outfits[Math.floor(random() * outfits.length)], outfitColor: pick("outfitColor"), background: pick("background"),
  };
}
