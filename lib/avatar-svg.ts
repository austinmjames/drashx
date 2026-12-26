import art from "@/data/avatar-parts.json";
import measuredHead from "@/data/avatar-head-bounds.json";
import { hatCovers, hatCoversEars, type Avatar } from "./avatar";
import { clothColors, hairColors, hues, lipColors, skins } from "./site-palette";

/** Draws an avatar from the artwork in `design/avatar-parts.svg`. The parts file is about 100 kB, so pages show the
 * image at `avatarSrc` and only the builder loads this in the browser. */
type Rig = "male" | "female"; // the artwork's names for its two head sizes: broad and slim
const parts: Record<string, string> = art.parts;
const channels = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const mix = (from: string, to: string, share: number) => {
  const end = channels(to);
  return `#${channels(from).map((value, index) => Math.round(value + (end[index] - value) * share).toString(16).padStart(2, "0")).join("")}`;
};
const lighter = (color: string, share: number) => mix(color, "#ffffff", share), darker = (color: string, share: number) => mix(color, "#000000", share);
const brightness = (hex: string) => { const [red, green, blue] = channels(hex); return (red * .3 + green * .59 + blue * .11) / 255; };

/** Moves a part drawn for one head onto the other, so everything fits everyone. */
const fits: Record<Rig, string> = { male: "translate(8.55 6.75) scale(.9332 .957)", female: "translate(-9.16 -7.05) scale(1.0716 1.0449)" };
type Bounds = [left: number, top: number, right: number, bottom: number];
const headPartBounds: Record<string, readonly number[]> = measuredHead.bounds;
/** Fit the complete selected head silhouette, not a clipped whole portrait.
 * Bounds come from actual SVG geometry (build-avatar-head-bounds.mjs); use the
 * same cross-rig transforms as the drawn parts, then leave room for strokes. */
function headPartBox(id: string, from: Rig | "unisex", to: Rig, shiftY = 0, clipY?: number): Bounds | null {
  const saved = headPartBounds[id];
  if (!saved) throw new Error(`Unmeasured avatar head part ${id}`);
  let [x, y, right, bottom] = saved;
  if (from !== "unisex" && from !== to) {
    const [dx, dy, sx, sy] = from === "male" ? [8.55, 6.75, .9332, .957] : [-9.16, -7.05, 1.0716, 1.0449];
    x = x * sx + dx; right = right * sx + dx; y = y * sy + dy; bottom = bottom * sy + dy;
  }
  y += shiftY; bottom += shiftY;
  if (clipY !== undefined) y = Math.max(clipY, y);
  return bottom >= y ? [x, y, right, bottom] : null;
}
function headViewBox(bounds: Bounds[]) {
  const left = Math.min(...bounds.map(b => b[0])), top = Math.min(...bounds.map(b => b[1])), right = Math.max(...bounds.map(b => b[2])), bottom = Math.max(...bounds.map(b => b[3]));
  // Navigation art is flat, so there are no shadow pixels outside this margin.
  const side = Math.ceil(Math.max(right - left, bottom - top)) + 12;
  return [((left + right - side) / 2).toFixed(2), ((top + bottom - side) / 2).toFixed(2), side, side].join(" ");
}

const hairParts: Record<Exclude<Avatar["hair"], "none">, [Rig, string]> = {
  buzz: ["male", "buzz"], "short-crop": ["male", "short-crop"], "side-part": ["male", "side-part"], quiff: ["male", "quiff"], swept: ["male", "silver-swept"], tousled: ["male", "tousled-crop"], "messy-short": ["male", "messy-short"],
  "curly-fade": ["male", "curly-fade"], curly: ["male", "curly"], wavy: ["male", "wavy"], "messy-medium": ["male", "messy-medium"], surfer: ["male", "surfer-waves"], long: ["male", "long-hair"], "messy-long": ["male", "messy-long"], "man-bun": ["male", "man-bun"],
  pixie: ["female", "short-pixie"], "curtain-bob": ["female", "curtain-bob"], "wavy-bob": ["female", "wavy-bob"], "messy-bob": ["female", "messy-bob"], "long-waves": ["female", "long-wavy"], "messy-waves": ["female", "messy-waves"], "curly-shoulder": ["female", "curly-shoulder"],
  "messy-bun": ["female", "messy-bun"], puffs: ["female", "puffs"], braid: ["female", "side-braid"], chignon: ["female", "low-chignon"], updo: ["female", "pinned-updo"],
};
const hatParts: Record<Exclude<Avatar["hat"], "none">, [Rig | "unisex", string]> = {
  kippah: ["male", "kippah"], "knit-kippah": ["male", "kippah-knit"], kufi: ["male", "kufi-plain"], "knit-kufi": ["male", "kufi"], turban: ["male", "turban"], tichel: ["female", "tichel"], "long-tichel": ["female", "tichel-long"], hijab: ["female", "hijab"], veil: ["female", "nun-veil"],
  fedora: ["unisex", "fedora"], "flat-cap": ["unisex", "flat-cap"], beanie: ["unisex", "beanie"], cap: ["unisex", "cap-forward"], "cap-backwards": ["unisex", "cap-backwards"], "cap-sideways": ["unisex", "cap-sideways"], crown: ["unisex", "crown"], tiara: ["unisex", "tiara"],
};
const outfitParts: Record<Avatar["outfit"], string> = {
  sweater: "knit-sweater", striped: "striped-sweater", vest: "sweater-vest", turtleneck: "turtleneck", hoodie: "hoodie", cardigan: "cardigan", "shirt-and-tie": "white-shirt-tie", blazer: "blazer-open-shirt", suit: "suit-jacket", denim: "denim-jacket", "utility-jacket": "utility-jacket",
  "zip-jacket": "zip-collar-jacket", "winter-coat": "winter-coat", plain: "modest-top", thobe: "thobe", clerical: "clerical-shirt", tallit: "shirt-with-tallit", "open-jacket": "open-jacket",
};
const beardParts: Record<Exclude<Avatar["beard"], "none">, string> = { shadow: "stubble", goatee: "goatee", "chin-strap": "chin-strap", trimmed: "trimmed-beard", gruff: "gruff", boxed: "boxed-beard", full: "full-beard", bushy: "lumberjack-beard", scruffy: "scruffy-beard", long: "scholar-long-beard" };
const mouthParts: Record<Avatar["mouth"], string> = { smile: "smile", gentle: "gentle", grin: "grin", calm: "calm", "big-laugh": "big-laugh", surprised: "surprised", straight: "straight-face", smirk: "cigar-smirk", kiss: "kissy-lips", "full-lips": "full-lips" };
const glassesParts: Record<Exclude<Avatar["glasses"], "none">, string> = { round: "round-dark", rectangular: "rectangular", browline: "browline", "cat-eye": "cat-eye", aviator: "aviator-shades", sport: "sport-shades", goggles: "snow-goggles" };
const necklaceParts: Record<Exclude<Avatar["necklace"], "none">, string> = { "silver-star": "star-of-david-silver", "gold-star": "star-of-david-gold", "silver-cross": "cross-silver", "gold-cross": "cross-gold", "silver-crescent": "crescent-silver", "gold-crescent": "crescent-gold" };
const extraParts: Record<Exclude<Avatar["extra"], "none">, string> = {
  "bow-tie": "bowtie-red", rose: "rose-tuck", "name-tag": "name-tag", "black-name-tag": "black-name-tag", monocle: "monocle", glow: "glow", "angel-wings": "angel-wings", "demon-wings": "demon-wings", "rubber-duck": "shoulder-duck", "party-horn": "party-horn", cigar: "cigar",
};

/** Which part of the picture a small preview shows. */
export const avatarViews = { all: "20 24 216 216", face: "66 74 124 124", eyes: "78 78 100 100", head: "36 24 184 184", outfit: "28 108 200 148", neck: "78 156 100 100", ears: "50 92 72 72" } as const;
export type AvatarView = keyof typeof avatarViews;

/** Every shade of a gradient, from the one color a person picked. */
const paint = (defs: string, id: string, shades: string[]) => {
  const start = defs.indexOf(`id="${id}"`), end = defs.indexOf("Gradient>", start);
  let next = 0;
  return defs.slice(0, start) + defs.slice(start, end).replace(/stop-color="[^"]*"/gu, () => `stop-color="${shades[Math.min(next++, shades.length - 1)]}"`) + defs.slice(end);
};
const fabric = (color: string) => [lighter(color, .16), color, darker(color, .12), darker(color, .26)];

export function avatarSvg(avatar: Avatar, view: AvatarView = "all", background: "solid" | "transparent" = "solid", composition: "portrait" | "head-only" = "portrait"): string {
  const rig: Rig = avatar.face === "slim" ? "female" : "male", male = rig === "male", covered = hatCovers(avatar.hat), earless = hatCoversEars(avatar.hat), hatRig = avatar.hat === "none" ? "unisex" : hatParts[avatar.hat][0];
  const headOnly = composition === "head-only", silhouette: Bounds[] = [];
  const include = (id: string, from: Rig | "unisex", shiftY = 0, clipY?: number) => {
    if (!headOnly) return;
    const box = headPartBox(id, from, rig, shiftY, clipY);
    if (box) silhouette.push(box);
  };
  const skin = skins[avatar.skin], deep = brightness(skin) < .55, hair = hairColors[avatar.hairColor], hat = clothColors[avatar.hatColor], hatSecond = clothColors[avatar.hatSecond], outfit = clothColors[avatar.outfitColor], trim = clothColors[avatar.outfitSecond], beard = hairColors[avatar.beardColor], lip = lipColors[avatar.lipColor];
  const part = (id: string) => { const found = parts[id]; if (found === undefined) throw new Error(`Unknown avatar part ${id}`); return found; };
  /** A part for this head: the one drawn for it, or the other head's, moved. */
  const own = (group: string, name: string) => part(`${group}--${rig}--${name}`);
  const fit = (from: Rig | "unisex", id: string) => from === "unisex" || from === rig ? part(id) : `<g transform="${fits[from]}">${part(id)}</g>`;
  const headPart = (from: Rig | "unisex", id: string) => { include(id, from); return fit(from, id); };
  const layer = (at: "front" | "back", kind: "hair" | "hat") => {
    if (kind === "hair" ? avatar.hair === "none" || covered : avatar.hat === "none") return "";
    const [from, name] = kind === "hair" ? hairParts[avatar.hair as keyof typeof hairParts] : hatParts[avatar.hat as keyof typeof hatParts], id = `${kind}--${from}--${name}-${at}`;
    if (!(id in parts)) return "";
    include(id, from, kind === "hat" && at === "front" && bare ? 9 : 0, kind === "hair" && pressed ? (male ? 90 : 92) : undefined);
    return fit(from, id);
  };
  // Closed hats press the hair down; a kippah, crown or tiara sits on top of it.
  const pressed = !covered && !["none", "kippah", "knit-kippah", "crown", "tiara"].includes(avatar.hat);
  const hairLayer = (at: "front" | "back") => { const drawn = layer(at, "hair"); return drawn && pressed ? `<g clip-path="url(#hairClip${male ? "Male" : "Female"}ClosedHat)">${drawn}</g>` : drawn; };
  // With no hair under it, a kippah sits lower.
  const bare = avatar.hair === "none" && avatar.hat.endsWith("kippah");
  const extra = avatar.extra, prop = extra === "none" ? "" : part(`prop--unisex--${extraParts[extra]}`), behind = extra === "glow" || extra.endsWith("-wings"), worn = extra === "bow-tie" || extra.endsWith("name-tag");
  // The flower is tucked in the hair, the monocle/cigar/horn attach to the
  // face, and glow belongs around the head. The other props (including old
  // wing recipes) are shoulder/clothing decorations, not navigation art.
  const headProp = ["rose", "monocle", "glow", "party-horn", "cigar"].includes(extra);
  if (headOnly && headProp) include(`prop--unisex--${extraParts[extra as Exclude<Avatar["extra"], "none">]}`, "unisex");
  include(`head--${rig}`, rig);
  // Sliders. The ranges are the artwork's safe ones: larger parts would leave a beard or run into the brows.
  const size = (step: string, least: number, most: number) => +step < 3 ? least + (1 - least) * +step / 3 : 1 + (most - 1) * (+step - 3) / 3;
  const scaled = (drawn: string, x: number, y: number, scale: number) => scale === 1 ? drawn : `<g transform="translate(${+(x * (1 - scale)).toFixed(2)} ${+(y * (1 - scale)).toFixed(2)}) scale(${+scale.toFixed(3)})">${drawn}</g>`;
  const eyeSize = size(avatar.eyeSize, .8, 1.18), eyeY = male ? 119.5 : 120, eyeGap = male ? 19.5 : 18.8;
  const drawnEyes = `${own("eyes", avatar.eyes === "lashes" ? "open" : avatar.eyes)}${avatar.eyes === "lashes" ? fit("female", "eyes--female--lashes") : ""}`;
  // Each eye grows around its own center, so the space between them stays.
  const eyes = eyeSize === 1 ? drawnEyes : [[-1, 0], [1, 128]].map(([side, x]) => `<clipPath id="eye${x}"><rect x="${x}" y="0" width="128" height="256"/></clipPath><g clip-path="url(#eye${x})">${scaled(drawnEyes, 128 + side * eyeGap, eyeY, eyeSize)}</g>`).join("");
  const age = avatar.age === "0" ? "" : ["crows-feet", "mouth-lines", "forehead-lines"].map(name => own("detail", name)).join("").replaceAll('opacity="0.22"', `opacity="${(+avatar.age / 6 * (deep ? .85 : .65)).toFixed(2)}"`);
  const brows = own("brow", avatar.brows), browLift = 3 - +avatar.browHeight;
  const marks = avatar.marks === "none" ? "" : part(`detail--unisex--${avatar.marks}`);
  // The highlights on the cheeks turn chalky on deeper skin.
  const head = deep ? part(`head--${rig}`).replace(/opacity="0\.(?:12|08)"/gu, 'opacity="0.04"').replace('opacity="0.16"', 'opacity="0.1"') : part(`head--${rig}`);

  // Lipstick goes under an open mouth and takes the place of a drawn line. A kiss and full lips are all lips already.
  // A cigar is held in an open mouth.
  const held = extra === "cigar" && !["smile", "grin", "big-laugh"].includes(avatar.mouth);
  const mouth = held ? "clench" : mouthParts[avatar.mouth], painted = avatar.lipColor !== "none" && !["kissy-lips", "full-lips"].includes(mouth);
  const drawnMouth = `${painted ? part(`lips--unisex--${mouth}`) : ""}${painted && !held && ["gentle", "calm", "straight", "smirk"].includes(avatar.mouth) ? part(`mouth--unisex--${mouth}`).replace(/stroke-width="2\.\d"/gu, 'stroke-width="1.3"') : part(`mouth--unisex--${mouth}`)}`;

  let defs = art.defs;
  const shade = mix(skin, "#5a2a1a", .2), shadow = mix(skin, "#3a1a10", .42), light = lighter(skin, deep ? .14 : .35);
  defs = paint(defs, "skinGrad", [light, skin, shade, shadow]);
  defs = paint(defs, "earGrad", [skin, shade, shadow]);
  defs = paint(defs, "neckGrad", [shadow, shade, skin]);
  defs = paint(defs, "noseGrad", [light, skin, shade]);
  // Further along the slider the cheeks are larger, redder and stronger.
  const blush = +avatar.blush / 6;
  defs = paint(defs, "blushGrad", [deep ? mix(skin, "#d22f3a", .4 + .5 * blush) : mix("#f09a96", "#e8354f", blush)]).replace(/(<radialGradient id="blushGrad"[\s\S]*?stop-opacity=")0\.55/u, "$11");
  defs = paint(defs, "hairGrad", fabric(hair));
  defs = paint(defs, "hairDarkGrad", [darker(hair, .2), darker(hair, .42)]);
  defs = paint(defs, "clothGrad", fabric(outfit));
  defs = paint(defs, "clothDarkGrad", [darker(outfit, .2), darker(outfit, .4)]);
  defs = paint(defs, "trimGrad", fabric(trim));
  defs = paint(defs, "trimDarkGrad", [darker(trim, .1), darker(trim, .24)]);
  defs = paint(defs, "beardGrad", fabric(beard));
  defs = paint(defs, "beardDarkGrad", [darker(beard, .2), darker(beard, .42)]);
  defs = paint(defs, "hwGrad", fabric(hat));
  defs = paint(defs, "hwAccentGrad", [lighter(hatSecond, .12), hatSecond, darker(hatSecond, .18)]);

  // The neck goes behind the clothes and shows again inside the neckline, under the collar.
  const neck = part(`neck--${rig}`), oneDrawing = ["tallit", "open-jacket"].includes(avatar.outfit), drawnOutfit = oneDrawing ? fit("male", `outfit--male--${outfitParts[avatar.outfit]}`) : own("outfit", outfitParts[avatar.outfit]);
  // A bow tie takes the place of a necktie.
  const outfitLayer = (extra === "bow-tie" ? drawnOutfit.replace(/<path data-tie=""[^>]*>/gu, "") : extra.endsWith("name-tag") ? drawnOutfit.replace(/<g data-pocket="">[^]*?<\/g>/gu, "") : drawnOutfit).replace(/<path data-neckline="" d="([^"]*)" fill="none"\/>/u, (_, opening: string) => `<clipPath id="neckline"><path d="${opening}"/></clipPath><g clip-path="url(#neckline)">${oneDrawing ? part("neck--male") : neck}</g>`);
  const body = [
    behind && (!headOnly || headProp) && prop, hairLayer("back"), layer("back", "hat"), !headOnly && neck, !headOnly && outfitLayer,
    !headOnly && avatar.necklace !== "none" && own("necklace", necklaceParts[avatar.necklace]), !headOnly && worn && prop,
    !earless && headPart(rig, `ears--${rig}`), head, avatar.blush !== "0" && `<g opacity="${(.2 + .6 * blush).toFixed(2)}">${part(`blush--${rig}`).replace(/r([xy])="([\d.]+)"/gu, (_, axis: string, size: string) => `r${axis}="${(+size * (.8 + .75 * blush)).toFixed(1)}"`)}</g>`, marks, age,
    avatar.beard !== "none" && `<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="122"><stop offset="0" stop-color="#ffffff" stop-opacity="0.1"/><stop offset="1" stop-color="#ffffff"/></linearGradient><mask id="sideburns" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><rect width="256" height="256" fill="url(#fade)"/></mask><g mask="url(#sideburns)">${headPart("male", `facialhair--male--${beardParts[avatar.beard]}`)}</g>`, eyes, browLift ? `<g transform="translate(0 ${browLift})">${brows}</g>` : brows,
    scaled(part(`nose--${rig}`), 128, male ? 133.5 : 134.4, size(avatar.noseSize, .85, 1.15)), scaled(drawnMouth, 128, male ? 154 : 154.5, size(avatar.mouthSize, .75, 1.2)),
    avatar.mustache !== "none" && fit("male", `mustache--male--${avatar.mustache}`), hairLayer("front"),
    avatar.sidelocks !== "none" && !covered && headPart("male", `peyot--male--peyot-${avatar.sidelocks}`),
    avatar.ears !== "none" && !earless && headPart(rig, `${["earbuds", "headphones"].includes(avatar.ears) ? "audio" : "earrings"}--${rig}--${avatar.ears}`),
    // The arms go behind the ears, so they end where the head does.
    avatar.glasses !== "none" && `<g clip-path="url(#headClip${male ? "Male" : "Female"})">${own("glasses", glassesParts[avatar.glasses])}</g>`, hatRig && (bare ? `<g transform="translate(0 9)">${layer("front", "hat")}</g>` : layer("front", "hat")), !behind && !worn && (!headOnly || headProp) && prop,
  ].filter(Boolean).join("").replaceAll("var(--brow-color, #2b1f1a)", darker(mix(hair, "#4a3a34", brightness(hair) > .6 ? .45 : 0), .3))
    .replaceAll("var(--lip, #d96b75)", lip).replaceAll("var(--lip-low, #c95a66)", darker(lip, .12)).replaceAll("var(--lip-line, #5f2c27)", painted ? darker(lip, .3) : "#5f2c27")
    .replaceAll("var(--frame, #23262e)", clothColors[avatar.glassesColor]).replaceAll("var(--frame-second, #23262e)", clothColors[avatar.glassesSecond]);
  const cleaned = body.replace(/ class="[^"]*"| data-[\w-]+="[^"]*"/gu, "");
  // At 36px shadows read as disconnected specks; leave the line art and
  // colors intact, but make navigation a clean flat graphic.
  const markup = headOnly ? cleaned.replace(/ filter="url\(#(?:softShadow|aoShadow)\)"/gu, "") : cleaned;
  // Only the gradients and patterns this picture uses.
  const used = (text: string) => new Set([...text.matchAll(/url\(#([\w-]+)\)/gu)].map(match => match[1])), wanted = used(markup);
  const kept = defs.replaceAll("var(--beard, #32231e)", darker(beard, .3)).split(/(?=<(?:linearGradient|radialGradient|pattern|filter|clipPath) id=)/u).filter(item => wanted.has(/id="([\w-]+)"/u.exec(item)?.[1] ?? "")).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${headOnly ? headViewBox(silhouette) : avatarViews[view]}"><defs>${kept}</defs>${!headOnly && background === "solid" ? `<rect width="256" height="256" fill="${hues[avatar.background][0]}"/>` : ""}${markup}</svg>`;
}
/** Shared navigation image: transparent, complete head, no neck or torso. */
export const avatarNavigationSvg = (avatar: Avatar) => avatarSvg(avatar, "all", "transparent", "head-only");
export const avatarDataUrl = (avatar: Avatar, view?: AvatarView) => `data:image/svg+xml,${encodeURIComponent(avatarSvg(avatar, view))}`;
