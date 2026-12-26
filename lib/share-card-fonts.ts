import { readFileSync } from "node:fs";
import { join } from "node:path";
import coverage from "@/data/share-card-font-coverage.json";

// Use only already installed, OFL-licensed type assets. Otherwise next/og's
// dynamic fallback requests missing glyph text from third-party font services.
// Coverage is the union of the cmap tables in these exact version-pinned files.
const fontFiles=[
  ["Share Geist","node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"],
  ["Share Hebrew","node_modules/@fontsource/noto-serif-hebrew/files/noto-serif-hebrew-hebrew-400-normal.woff"],
  ["Share Arabic","public/fonts/NotoNaskhArabic-Regular.ttf"],
  ...["cyrillic","cyrillic-ext","greek","greek-ext","latin","latin-ext","math","vietnamese"].map(subset=>[`Share ${subset}`,`node_modules/@fontsource/noto-serif/files/noto-serif-${subset}-400-normal.woff`]),
];
let loaded:ReturnType<typeof load>|undefined;
function load(){return fontFiles.map(([name,path])=>({name,data:readFileSync(join(process.cwd(),path)),weight:400 as const,style:"normal" as const}));}
export const shareCardFonts=()=>loaded??=load();
export const shareCardFontFamily=fontFiles.map(([name])=>name).join(", ");
const segmenter=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const supported=(code:number)=>coverage.some(([start,end])=>code>=start&&code<=end);
/** Keep full original text in metadata. For rare scripts not in the bundled
 * fonts, or emoji requiring a remote asset, use one visible replacement per
 * grapheme in the raster only. Never forward a public identity to a font API. */
export function rasterShareText(text:string){return Array.from(segmenter.segment(text),({segment})=>!/[\p{Extended_Pictographic}\u200d\ufe0f]/u.test(segment)&&Array.from(segment).every(char=>supported(char.codePointAt(0)!))?segment:"�").join("");}
