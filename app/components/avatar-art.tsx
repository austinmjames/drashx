import type { ReactNode } from "react";
import { hatHidesEars, hatHidesHair, type Avatar } from "@/lib/avatar";

/* One drawing: a bust in one box, flat color, one ink line. Every face
 * shares the same skull, so hair, hats and glasses fit whatever is chosen. */
const jaws: Record<Avatar["face"], [path: string, chin: number]> = {
  oval: ["C67 57 59 65 50 65C41 65 33 57 33 46", 65], round: ["C67 58.5 60 63.5 50 63.5C40 63.5 33 58.5 33 46", 63.5],
  square: ["C67 55 66 59.5 62 62C58 65 42 65 38 62C34 59.5 33 55 33 46", 65], heart: ["C67 54 57 66.5 50 66.5C43 66.5 33 54 33 46", 66.5],
  long: ["C67 60 59 69 50 69C41 69 33 60 33 46", 69],
};
const cap = "M32.5 41C31 27 39 19.5 50 19.5C61 19.5 69 27 67.5 41";
/** Hair behind the head, and hair in front of it. */
const hair: Record<Avatar["hair"], [back: string, front: string]> = {
  none: ["", ""],
  buzz: ["", "M33 39C32.5 27.5 40.5 21.5 50 21.5C59.5 21.5 67.5 27.5 67 39C65.5 33 61 30 50 30C39 30 34.5 33 33 39Z"],
  sides: ["", "M33 47C29.5 42 30 35 34 32C36.5 34 35.5 40 33 47ZM67 47C70.5 42 70 35 66 32C63.5 34 64.5 40 67 47Z"],
  short: ["", `${cap}C66 36 64.5 33 62 31C55 33.5 44 33 39 30.5C36 33 34 36 32.5 41Z`],
  "side-part": ["", `${cap}C66.5 36 65 33 63 31.5C55 32.5 47 30.5 43 26C41 31 36 34 32.5 41Z`],
  swept: ["", "M32.5 41C30 26 38 16.5 51 17C63 17 70 25 67.5 41C66.5 36 65.5 33.5 64 32C57 33 50 31 46 28C43 32 36 32 32.5 41Z"],
  quiff: ["", "M32.5 41C31 31 34 25 38 22C38 15 48 12 56 14.5C65 17 69.5 27 67.5 41C66.5 36 65 32 62 29.5C54 31.5 44 31 38.5 28.5C35.5 32 34 36 32.5 41Z"],
  spiky: ["", "M32.5 41L30 31L34.5 30L33 21L40 23.5L41.5 15.5L48 20.5L53 14L57 20.5L64 17L64 25L70 26.5L66.5 32L67.5 41C66 36 64 33 61 31C54 33 45 33 39 31C36 33 34 36 32.5 41Z"],
  fringe: ["", `${cap}L67 38C63 39 60 38.5 57.5 36C53 38.5 47 38.5 42.5 36C40 38.5 37 39 33 38Z`],
  waves: ["", "M32.5 42C28 38 29 32 32 30C30 24 36 20 40 20.5C43 15.5 51 15.5 54 18.5C60 16.5 66 20.5 66.5 25C71 28 72 37 67.5 42C67 37 65 34 62 32C58 34.5 54 33.5 51 31C47 34.5 41 34 38.5 31.5C35 34 33.5 37 32.5 42Z"],
  curls: ["", "M32.5 42C27.5 41 27 34.5 31 32.5C28 27.5 32 22 36.5 23C38 17.5 44.5 16.5 47.5 19C51.5 15 59 16.5 60.5 21C66 20 70.5 25 68.5 29.5C73 33 72.5 41 67.5 42C67.5 38 66 36 63.5 35.5C62 32.5 58.5 32 56.5 34C54 31 50 31 48 33.5C45.5 31 41.5 32 40.5 34.5C36.5 33.5 33.5 37 32.5 42Z"],
  coils: ["", "M32.5 41C29 40 29 36 31.5 35C28.5 32 31 28 34 28.5C32.5 24.5 36.5 21.5 39.5 23.5C40 19.5 45 18.5 47 21.5C49 18 54 18.5 55 21.5C58 18.5 62 20.5 62 24C65.5 23.5 68 27 66 29.5C70 30 71 34 68 36C70 38 70 40.5 67.5 41C66.5 36.5 64.5 34 62 32.5C55 34 45 34 38 32.5C35.5 34 33.5 36.5 32.5 41Z"],
  afro: ["M50 9.5C66 9.5 76 20 76 33C76 45 69.5 52 63 53H37C30.5 52 24 45 24 33C24 20 34 9.5 50 9.5Z", "M33 40C33 33 40 28.5 50 28.5C60 28.5 67 33 67 40C70 30 66 20 50 20C34 20 30 30 33 40Z"],
  pixie: ["", "M32.5 47C30 40 29.5 30 35 24C42 16 60 16.5 66 26C69 32 68.5 41 67.5 47C66 44 65.5 40 65 37C58 38 49 35 45 29C43.5 35 37.5 38 35 38C35 42 34 45 32.5 47Z"],
  bob: ["M31 30C26 40 27.5 54 29.5 60C33 62.5 38 62 41 60H59C62 62 67 62.5 70.5 60C72.5 54 74 40 69 30Z", `${cap}C67 37 66 35 65 34C56 34.5 47 32 44 27C42 32 36 35 32.5 41Z`],
  "wavy-bob": ["M32 28C24 34 27 42 25.5 48C24 56 29 63 35 62C38 63.5 41 62 42 60H58C59 62 62 63.5 65 62C71 63 76 56 74.5 48C73 42 76 34 68 28Z", "M32.5 42C30 27 38 18.5 50 18.5C62 18.5 70 27 67.5 42C66 36 62 34 57 32.5C53 31 51 29 50 26.5C49 29 47 31 43 32.5C38 34 34 36 32.5 42Z"],
  straight: ["M31.5 29C27 42 27.5 66 28 80H40L42 60H58L60 80H72C72.5 66 73 42 68.5 29Z", "M32.5 43C30.5 27 38.5 19 50 19C61.5 19 69.5 27 67.5 43C66 35 58 31.5 50 26C42 31.5 34 35 32.5 43Z"],
  "long-waves": ["M32 28C23 36 29 44 25.5 53C22 62 28 69 26 80H41L42 60H58L59 80H74C72 69 78 62 74.5 53C71 44 77 36 68 28Z", `M32.5 43C30 27 38 18.5 50 18.5C62 18.5 70 27 67.5 43C66.5 37 65 35 63 34C55 34 47 31 44 27C42 33 34 34 32.5 43Z`],
  "long-curls": ["M34 24C25 25 23 33 26.5 37C21 41 22 48 25.5 50C20.5 54 21.5 62 26 63.5C23 69 27 77 33 76C36 79 41 77 41.5 73L43 60H57L58.5 73C59 77 64 79 67 76C73 77 77 69 74 63.5C78.5 62 79.5 54 74.5 50C78 48 79 41 73.5 37C77 33 75 25 66 24Z", "M32.5 42C28.5 39 29 33 32 31C31 25 36 21 40.5 22C43 17.5 50 17.5 52.5 20.5C58 18 64 21 65 26C69.5 28 71.5 38 67.5 42C67 38 65 35.5 62.5 35C60.5 32 57 32 55 34C52.5 31.5 49 31.5 47 34C44.5 31.5 40.5 32.5 39.5 35C36 34.5 33.5 38 32.5 42Z"],
  bun: ["M50 7C56 7 60 11 60 15.5C60 20 56 23 50 23C44 23 40 20 40 15.5C40 11 44 7 50 7Z", `${cap}C66.5 35 60 30 50 30C40 30 33.5 35 32.5 41Z`],
  "top-knot": ["M50 11C54 11 57 14 57 17.5C57 20 54 22 50 22C46 22 43 20 43 17.5C43 14 46 11 50 11Z", "M33 38C32.5 27 40.5 21 50 21C59.5 21 67.5 27 67 38C65 32 60 28.5 50 28.5C40 28.5 35 32 33 38Z"],
  ponytail: ["M62 20C72 15 80 22 79.5 33C79 44 76 52 78 61C70 60 67 52 68 42C68.5 34 68 27 62 24Z", `${cap}C66.5 36 65 33.5 63 32C55 33 47 31 44 26.5C42 31 36 34 32.5 41Z`],
  braids: ["M31.5 40C27 42 26.5 47 29.5 49.5C26.5 52 26.5 57 29.5 59.5C26.5 62 27 67 30 69C28.5 73 30 77 33 79C36 77 37.5 73 36 69C39 67 39 62 36.5 59.5L36 40ZM68.5 40C73 42 73.5 47 70.5 49.5C73.5 52 73.5 57 70.5 59.5C73.5 62 73 67 70 69C71.5 73 70 77 67 79C64 77 62.5 73 64 69C61 67 61 62 63.5 59.5L64 40Z", "M32.5 43C30.5 27 38.5 19 50 19C61.5 19 69.5 27 67.5 43C66 35 58 32 50 26C42 32 34 35 32.5 43Z"],
  locs: ["M31 30C26 38 26 58 27 72C27.5 75 31 75 31.5 72L32.5 66V74C33 77 37 77 37.5 74L40 58H60L62.5 74C63 77 67 77 67.5 74V66L68.5 72C69 75 72.5 75 73 72C74 58 74 38 69 30Z", "M32.5 45C28 40 29 27 37 22C44 17 56 17 63 22C71 27 72 40 67.5 45C66.5 40 66 37 64.5 34.5L60 37L57 31L51 34.5L48 29.5L43 35.5L40 32L36 38C34.5 40 33.5 42 32.5 45Z"],
};
const hats: Partial<Record<Avatar["hat"], ReactNode>> = {
  kippah: <path d="M36.5 26C38 19.5 44 17 50 17C56 17 62 19.5 63.5 26C55 22.5 45 22.5 36.5 26Z" />,
  skullcap: <path d="M38 24.5C40 18 45 16 50 16C55 16 60 18 62 24.5C54 21.5 46 21.5 38 24.5ZM50 16V13.5" />,
  brimmed: <><path d="M35 32C34.5 20 37 12 42 11.5C45 11.5 47 13.5 50 13.5C53 13.5 55 11.5 58 11.5C63 12 65.5 20 65 32Z" /><path d="M35 27.5C44 30 56 30 65 27.5V32H35Z" fill="var(--art-ink)" /><path d="M20 32C28 28.5 40 30.5 50 30.5C60 30.5 72 28.5 80 32C74 37 62 37 50 37C38 37 26 37 20 32Z" /></>,
  shtreimel: <><path d="M36 20C39 14.5 61 14.5 64 20Z" fill="var(--art-ink)" /><path d="M27 27C27 20 33 19 38 19.5C46 17.5 54 17.5 62 19.5C67 19 73 20 73 27C73 34 67 35.5 62 34.5C54 36.5 46 36.5 38 34.5C33 35.5 27 34 27 27Z" /><path d="M34 23L32.5 30M41 21.5L40 31.5M50 21V32M59 21.5L60 31.5M66 23L67.5 30" fill="none" /></>,
  kufi: <><path d="M33 35V24C33 18.5 41 16 50 16C59 16 67 18.5 67 24V35C56 31.5 44 31.5 33 35Z" /><path d="M33 29.5C44 26 56 26 67 29.5" fill="none" /></>,
  turban: <><path d="M31 37C26 24 36 11.5 50 11.5C64 11.5 74 24 69 37C64 32 58 29 50 29C42 29 36 32 31 37Z" /><path d="M50 29C42 24 40 19 41 13M50 29C58 24 60 19 59 13M34 32C33 26 35 20 38 16.5M66 32C67 26 65 20 62 16.5" fill="none" /></>,
  wrap: <><path d="M58 17C64 9 74 11 73 17C78 21 72 28 65 25Z" /><path d="M31.5 38C29 24 38 15.5 50 15.5C62 15.5 71 24 68.5 38C62 31.5 56 30 50 30C44 30 38 31.5 31.5 38Z" /><path d="M34 31C42 25 54 22 63 19.5M46 30C54 27.5 61 25 67 26" fill="none" /></>,
  headscarf: <path d="M30.5 52C27 30 36 16.5 50 16.5C64 16.5 73 30 69.5 52C71 58 73 63 75 67C68 68 64 63 64.5 56C67 45 66.5 33 50 29.5C33.5 33 33 45 35.5 56C36 63 32 68 25 67C27 63 29 58 30.5 52Z" />,
  cap: <><path d="M33 33C32 21.5 39 15.5 50 15.5C61 15.5 68 21.5 67 33C56 30 44 30 33 33Z" /><path d="M36 32C46 28 60 29 67 33C73 34 77 36 79 39C70 40.5 60 36 50 35.5C44 35 39 34.5 36 32Z" /><path d="M50 15.5V29.5" fill="none" /></>,
  beanie: <><path d="M33 30C32 18.5 40 13.5 50 13.5C60 13.5 68 18.5 67 30Z" /><path d="M32 28.5C44 25.5 56 25.5 68 28.5C69 31 69 33.5 68 36C56 33 44 33 32 36C31 33.5 31 31 32 28.5Z" /></>,
  beret: <path d="M32 33C22 28 27 15.5 44 14C58 12.5 76 18 75 26C74 32 68 33 67 34C56 29.5 44 29.5 32 33ZM51 13.5L52.5 10" />,
};
/** Coverings drawn as cloth around the face. */
const cloth = "M50 13.5C66 13.5 74 26 73 42C72.5 54 76 66 82 76C72 86 28 86 18 76C24 66 27.5 54 27 42C26 26 34 13.5 50 13.5Z";
const opening = "M50 27.5C60 27.5 65.5 34 65.5 45C65.5 56 58.5 64 50 64C41.5 64 34.5 56 34.5 45C34.5 34 40 27.5 50 27.5Z";
const shoulders = "C76 78.5 85 85 86 101H14C15 85 24 78.5 38 75.5";
const body = `M38 75.5C42 83 58 83 62 75.5${shoulders}Z`;
const collarLeft = "M42 72L38 75.5L43.5 85L50 78Z", collarRight = "M58 72L62 75.5L56.5 85L50 78Z";

function Outfit({ outfit }: { outfit: Avatar["outfit"] }) {
  const lapels = <><path d="M41 74L50 92L59 74L62 75.5L58 88L50 101L42 88L38 75.5Z" /></>;
  const shirt = <path d="M41 74.5L50 95L59 74.5C55 79 45 79 41 74.5Z" fill="var(--art-white)" />;
  switch (outfit) {
    case "tee": return <><path d={body} /><path d="M29 101L30.5 92M71 101L69.5 92" fill="none" /></>;
    case "crew": return <><path d={body} /><path d="M38.5 75.5C41 86 59 86 61.5 75.5" fill="none" /></>;
    case "v-neck": return <><path d={body} /><path d="M41 74L50 88L59 74C55 78 45 78 41 74Z" fill="var(--art-skin)" /></>;
    case "collar": return <><path d={body} /><path d="M50 79V101" fill="none" /><path d={collarLeft + collarRight} /><circle cx="50" cy="90" r=".8" fill="var(--art-ink)" /></>;
    case "polo": return <><path d={body} /><path d="M46.5 78H53.5V93H46.5Z" /><path d={collarLeft + collarRight} /></>;
    case "hoodie": return <><path d={body} /><path d="M36 76C30 71 36 66 41 69C43 80 57 80 59 69C64 66 70 71 64 76C60 86 40 86 36 76Z" /><path d="M45 83V93M55 83V93" fill="none" /></>;
    case "turtleneck": return <><path d={body} /><path d="M41 66C46 69 54 69 59 66L59.5 75C54 78.5 46 78.5 40.5 75Z" /></>;
    case "blazer": return <><path d={body} /><path d="M42 77C46 81 54 81 58 77L50 97Z" fill="var(--art-white)" />{lapels}</>;
    case "suit": return <><path d={body} />{shirt}<path d="M48 80H52L51.3 83.5L53 92L50 97L47 92L48.7 83.5Z" />{lapels}</>;
    case "bow-tie": return <><path d={body} />{shirt}{lapels}<path d="M50 80L43.5 76.5V83.5ZM50 80L56.5 76.5V83.5Z" fill="var(--art-ink)" /></>;
    case "clerical": return <><path d={body} /><path d="M41 68.5C46 71.5 54 71.5 59 68.5L59.5 75.5C54 79 46 79 40.5 75.5Z" /><path d="M46.5 71.3H53.5V77.4H46.5Z" fill="var(--art-white)" /></>;
    case "robe": return <><path d={body} /><path d="M38 75.5L54 101M62 75.5L46 101" fill="none" /></>;
    case "prayer-shawl": return <><path d={body} /><path d="M41 74.5L50 90L59 74.5C55 79 45 79 41 74.5Z" fill="var(--art-skin)" /><path d="M38 74.5C28 76 20 80 17 88L15 101H42L43 86ZM62 74.5C72 76 80 80 83 88L85 101H58L57 86Z" fill="var(--art-white)" /><path d="M16.5 92.5H42.5M16 96H42.3M83.5 92.5H57.5M84 96H57.7" fill="none" stroke="var(--art-outfit)" /></>;
    case "dress": return <><path d="M14 101C15 85 24 78.5 38 75.5C41 74.5 42.5 73 42.5 70H57.5C57.5 73 59 74.5 62 75.5C76 78.5 85 85 86 101Z" fill="var(--art-skin)" /><path d="M27 101L31 78C36 90 43 89 50 85C57 89 64 90 69 78L73 101Z" /></>;
  }
}
function Face({ a }: { a: Avatar }) {
  const line = { fill: "none" } as const, ink = { fill: "var(--art-ink)", stroke: "none" } as const, hairline = { fill: "none", stroke: "var(--art-hair-line)" } as const;
  const eyes: Record<Avatar["eyes"], ReactNode> = {
    dots: <><circle cx="42.5" cy="45" r="1.9" {...ink} /><circle cx="57.5" cy="45" r="1.9" {...ink} /></>,
    round: <><circle cx="42.5" cy="45" r="3.2" fill="var(--art-white)" /><circle cx="57.5" cy="45" r="3.2" fill="var(--art-white)" /><circle cx="42.8" cy="45.2" r="1.6" {...ink} /><circle cx="57.2" cy="45.2" r="1.6" {...ink} /></>,
    almond: <><path d="M38.5 45.5C40.5 42.3 44.5 42.3 46.5 45.5C44.5 47.5 40.5 47.5 38.5 45.5ZM53.5 45.5C55.5 42.3 59.5 42.3 61.5 45.5C59.5 47.5 55.5 47.5 53.5 45.5Z" fill="var(--art-white)" /><circle cx="42.6" cy="45" r="1.5" {...ink} /><circle cx="57.4" cy="45" r="1.5" {...ink} /></>,
    smiling: <path d="M39.5 46C41 43.5 44 43.5 45.5 46M54.5 46C56 43.5 59 43.5 60.5 46" {...line} />,
    sleepy: <><path d="M39 44.5H46M54 44.5H61" {...line} /><path d="M41 45A1.8 1.8 0 0 0 44.5 45ZM55.5 45A1.8 1.8 0 0 0 59 45Z" {...ink} /></>,
    lashes: <><circle cx="42.8" cy="45.3" r="1.9" {...ink} /><circle cx="57.2" cy="45.3" r="1.9" {...ink} /><path d="M45.5 43.5C43.5 41.8 41 42 39.3 43.8L37.8 42.6M54.5 43.5C56.5 41.8 59 42 60.7 43.8L62.2 42.6" {...line} /></>,
  };
  const brows: Record<Avatar["brows"], ReactNode> = {
    none: null, soft: <path d="M39.5 39.8C41 38.8 44 38.8 45.5 39.8M54.5 39.8C56 38.8 59 38.8 60.5 39.8" {...line} />, flat: <path d="M39 39H46M54 39H61" {...line} />,
    arched: <path d="M38.5 40C40 37 43.5 36.8 46 39M61.5 40C60 37 56.5 36.8 54 39" {...line} />, thick: <path d="M39 39.3C41 38 44 38 46 39M61 39.3C59 38 56 38 54 39" {...line} strokeWidth="2.8" />,
  };
  const nose: Record<Avatar["nose"], ReactNode> = {
    none: null, soft: <path d="M50 46.5C51.5 48.5 52 50 50.5 51H49" {...line} />, button: <path d="M48 50.5C49 52 51 52 52 50.5" {...line} />,
    straight: <path d="M49.5 44V51H52" {...line} />, wide: <path d="M46.5 50C46.8 52 48.5 51.5 50 51.8C51.5 51.5 53.2 52 53.5 50" {...line} />,
  };
  const mouth: Record<Avatar["mouth"], ReactNode> = {
    smile: <path d="M45 56C47.5 58.8 52.5 58.8 55 56" {...line} />, grin: <path d="M44 55H56C55 60.5 45 60.5 44 55Z" fill="var(--art-white)" />, calm: <path d="M46 57H54" {...line} />,
    smirk: <path d="M46 57.5C49 58.3 53 57.5 55 55" {...line} />, open: <path d="M46 55.5H54C54 60 46 60 46 55.5Z" fill="var(--art-ink)" />,
    full: <path d="M44.5 56.8C47 54.2 49 54.5 50 55.3C51 54.5 53 54.2 55.5 56.8C53 60 47 60 44.5 56.8ZM45 56.8H55" fill="var(--art-lip)" />,
  };
  const [jaw, chin] = jaws[a.face];
  const drop = { stubble: 0, short: 1.5, full: 6, long: 20 }[a.beard as "stubble" | "short" | "full" | "long"];
  const beard = drop === undefined ? "" : `M67.3 44C68.3 57 ${a.beard === "long" ? 64 : 61.5} ${chin + drop} 50 ${chin + drop}C${a.beard === "long" ? 36 : 38.5} ${chin + drop} 31.7 57 32.7 44C35 50 38 53 41.5 52.5C45 50.5 55 50.5 58.5 52.5C62 53 65 50 67.3 44Z`;
  return <>
    {a.marks === "blush" && <g fill="var(--art-lip)" stroke="none" opacity=".45"><circle cx="38.5" cy="51" r="3" /><circle cx="61.5" cy="51" r="3" /></g>}
    {a.marks === "freckles" && <g {...ink} opacity=".55"><circle cx="38.5" cy="50" r=".8" /><circle cx="41" cy="51.5" r=".8" /><circle cx="43.5" cy="50" r=".8" /><circle cx="56.5" cy="50" r=".8" /><circle cx="59" cy="51.5" r=".8" /><circle cx="61.5" cy="50" r=".8" /></g>}
    {a.marks === "mole" && <circle cx="58.5" cy="54" r="1" {...ink} />}
    {a.marks === "lines" && <path d="M43 34.5C47 33.5 53 33.5 57 34.5M36.5 47.5L35.2 48.8M63.5 47.5L64.8 48.8M42.5 51.5C41.5 52.5 41 53.5 41 55M57.5 51.5C58.5 52.5 59 53.5 59 55" {...line} strokeWidth="1.1" opacity=".6" />}
    {beard && <path d={beard} fill="var(--art-hair)" {...(a.beard === "stubble" ? { stroke: "none", opacity: .3 } : {})} />}
    {a.beard === "mustache" && <path d="M50 52.8C46.5 51 42.5 53 40.5 56.5C45 57 48 56.3 50 54.8C52 56.3 55 57 59.5 56.5C57.5 53 53.5 51 50 52.8Z" fill="var(--art-hair)" />}
    {a.beard === "goatee" && <path d={`M43.5 59.5C46 62 54 62 56.5 59.5C57.5 ${chin} 54 ${chin + 5} 50 ${chin + 5}C46 ${chin + 5} 42.5 ${chin} 43.5 59.5Z`} fill="var(--art-hair)" />}
    {["short", "full", "long"].includes(a.beard) && a.mouth !== "grin" && a.mouth !== "open" ? <path d="M45 56C47 54.5 53 54.5 55 56C53.5 59 46.5 59 45 56Z" fill="var(--art-lip)" strokeWidth="1.2" /> : mouth[a.mouth]}
    {nose[a.nose]}{eyes[a.eyes]}<g {...hairline}>{brows[a.brows]}</g>
  </>;
}
function Glasses({ glasses }: { glasses: Avatar["glasses"] }) {
  const lens = { fill: "var(--art-white)", fillOpacity: .35 }, arms = <path d="M35.5 44.5L33 43.5M64.5 44.5L67 43.5M47.5 44.5C49 43.5 51 43.5 52.5 44.5" fill="none" />;
  switch (glasses) {
    case "none": return null;
    case "round": return <><g {...lens}><circle cx="41.5" cy="45" r="6" /><circle cx="58.5" cy="45" r="6" /></g>{arms}</>;
    case "square": return <><g {...lens}><rect x="35.5" y="40" width="12" height="10" rx="2.5" /><rect x="52.5" y="40" width="12" height="10" rx="2.5" /></g>{arms}</>;
    case "half": return <><path d="M36 46H47V47.5C47 52.5 36 52.5 36 47.5ZM53 46H64V47.5C64 52.5 53 52.5 53 47.5Z" {...lens} /><path d="M47 46.5C49 45.5 51 45.5 53 46.5M36 46L33 44M64 46L67 44" fill="none" /></>;
    case "cat-eye": return <><path d="M34 39.5C39 40 47 40 47.5 43.5C47.5 53 36.5 52 36 45ZM66 39.5C61 40 53 40 52.5 43.5C52.5 53 63.5 52 64 45Z" {...lens} />{arms}</>;
    case "shades": return <><path d="M35 41H48V44C48 52 36 52 35 44ZM52 41H65V44C64 52 52 52 52 44Z" fill="var(--art-ink)" /><path d="M48 42.5H52M35 42.5L33 42M65 42.5L67 42" fill="none" /></>;
  }
}
function Sidelocks({ sidelocks }: { sidelocks: Avatar["sidelocks"] }) {
  if (sidelocks === "none") return null;
  const d = { short: "M34 40V52M66 40V52", curled: "M34 40C31.5 44 36.5 46 34 49.5C31.5 53 36.5 55 34 58.5M66 40C68.5 44 63.5 46 66 49.5C68.5 53 63.5 55 66 58.5", long: "M34 40C31.5 44 36.5 47 34 51C31.5 55 36.5 58 34 62C31.5 66 36 69 34 73M66 40C68.5 44 63.5 47 66 51C68.5 55 63.5 58 66 62C68.5 66 64 69 66 73" }[sidelocks];
  return <><path d={d} fill="none" strokeWidth="4.6" /><path d={d} fill="none" stroke="var(--art-hair)" strokeWidth="2.2" /></>;
}

/** The portrait on its own background. Decorative: the person's name is always next to it. */
export function AvatarArt({ avatar: a, className = "size-8" }: { avatar: Avatar; className?: string }) {
  const covered = hatHidesHair(a.hat), wrapped = ["hijab", "niqab", "veil"].includes(a.hat), [back, front] = hair[a.hair];
  const longBack = ["bob", "wavy-bob", "straight", "long-waves", "long-curls", "braids", "locs"].includes(a.hair), showBack = back && (!covered || (longBack && !hatHidesEars(a.hat) && !["wrap", "turban"].includes(a.hat)));
  const solid = (value: string) => value === "white" ? "var(--art-white)" : `var(--hue-${value})`;
  const style = { "--art-skin": `var(--skin-${a.skin})`, "--art-hair": `var(--hair-${a.hairColor})`, "--art-hair-line": ["blond", "silver", "white", "ginger"].includes(a.hairColor) ? "var(--art-ink)" : `var(--hair-${a.hairColor})`, "--art-hat": solid(a.hatColor), "--art-outfit": solid(a.outfitColor), background: `var(--hue-${a.background}-soft)` } as React.CSSProperties;
  return <span aria-hidden="true" data-avatar className={`inline-block shrink-0 overflow-hidden rounded-full ${className}`} style={style}>
    <svg viewBox="6 6 88 88" className="size-full" stroke="var(--art-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {showBack && <path d={back} fill="var(--art-hair)" />}
      {a.hat === "veil" && <path d="M50 11C70 11 77 28 77 46C77 64 82 78 86 88H14C18 78 23 64 23 46C23 28 30 11 50 11Z" fill="var(--art-hat)" />}
      {!wrapped && !hatHidesEars(a.hat) && <path d="M34 41C29 38.5 27.5 43 29 47C30 50.5 32.5 52 34.5 50.5ZM66 41C71 38.5 72.5 43 71 47C70 50.5 67.5 52 65.5 50.5Z" fill="var(--art-skin)" />}
      <path d="M42.5 58V71C42.5 74 40 75.5 36.5 77L50 90L63.5 77C60 75.5 57.5 74 57.5 71V58Z" fill="var(--art-skin)" />
      <g fill="var(--art-outfit)"><Outfit outfit={a.outfit} /></g>
      <path d={`M33 46V40C33 29 40 23 50 23C60 23 67 29 67 40V46${jaws[a.face][0]}Z`} fill="var(--art-skin)" />
      <Face a={a} />
      {!wrapped && <Sidelocks sidelocks={a.sidelocks} />}
      {front && !covered && <path d={front} fill="var(--art-hair)" />}
      {covered && !wrapped && a.hair !== "none" && !["wrap", "turban", "headscarf"].includes(a.hat) && <path d="M33 34V44C34.5 43 35.5 40 35.5 34ZM67 34V44C65.5 43 64.5 40 64.5 34Z" fill="var(--art-hair)" />}
      <Glasses glasses={a.glasses} />
      <g fill="var(--art-hat)">
        {hats[a.hat]}
        {(a.hat === "hijab" || a.hat === "niqab") && <path d={cloth + (a.hat === "hijab" ? opening : "M35 40C44 37 56 37 65 40V49C56 51.5 44 51.5 35 49Z")} fillRule="evenodd" />}
        {a.hat === "hijab" && <path d="M36 58C42 70 60 72 72 66" fill="none" />}
        {a.hat === "veil" && <><path d={"M50 14.5C65 14.5 71 27 70 42C69.5 56 68 68 60 74H40C32 68 30.5 56 30 42C29 27 35 14.5 50 14.5Z" + opening} fill="var(--art-white)" fillRule="evenodd" /><path d="M27 46C24 22 36 11 50 11C64 11 76 22 73 46C71 30 63 23.5 50 23.5C37 23.5 29 30 27 46Z" /></>}
      </g>
      {!hatHidesEars(a.hat) && <>
        {a.ears === "studs" && <g fill="var(--hue-gold-soft)"><circle cx="31" cy="51.5" r="1.7" /><circle cx="69" cy="51.5" r="1.7" /></g>}
        {a.ears === "hoops" && <g fill="none" stroke="var(--hue-gold)"><circle cx="30.5" cy="55" r="3.6" /><circle cx="69.5" cy="55" r="3.6" /></g>}
        {a.ears === "drops" && <path d="M31 51V55M69 51V55M31 55L29 60H33ZM69 55L67 60H71Z" fill="var(--hue-gold-soft)" />}
        {a.ears === "hearing-aid" && <path d="M69 40C74 39 75 46 71.5 50" fill="none" stroke="var(--hue-gray)" strokeWidth="3" />}
        {a.ears === "headphones" && <><path d="M30 44C28 24 38 14.5 50 14.5C62 14.5 72 24 70 44" fill="none" strokeWidth="3" /><path d="M27 41H32.5V54H27C24.5 54 24.5 41 27 41ZM73 41H67.5V54H73C75.5 54 75.5 41 73 41Z" fill="var(--hue-gray)" /></>}
      </>}
    </svg>
  </span>;
}
