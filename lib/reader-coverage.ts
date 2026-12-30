/** Named theme roles map to CSS variables centrally, never arbitrary user CSS. */
export const COVERAGE_GROUPS=[
 {id:"bright",label:"Bright",colors:["crimson","orange","emerald","cobalt","magenta"]},
 {id:"pastel",label:"Pastel",colors:["blue","teal","violet","gold","rose"]},
 {id:"gray",label:"Gray",colors:["light-gray","slate","dark-gray"]},
] as const;
export type CoverageColor=(typeof COVERAGE_GROUPS)[number]["colors"][number];
export const COVERAGE_COLORS:readonly CoverageColor[]=COVERAGE_GROUPS.flatMap(group=>[...group.colors]);
export type CoverageChoice=CoverageColor|"default";
export type CoverageLane="commentary"|"translation";
export type ReaderCoveragePrefs={
 showCommentary:boolean;showTranslation:boolean;commentaryColor:CoverageChoice;translationColor:CoverageChoice;
};
export const DEFAULT_COVERAGE:ReaderCoveragePrefs={showCommentary:true,showTranslation:true,commentaryColor:"default",translationColor:"default"};
export const COVERAGE_LABELS:Record<CoverageChoice,string>={default:"Default",crimson:"Crimson",orange:"Orange",emerald:"Emerald",cobalt:"Cobalt",magenta:"Magenta",blue:"Pastel blue",teal:"Pastel mint",violet:"Pastel lavender",gold:"Pastel gold",rose:"Pastel rose","light-gray":"Light gray",slate:"Medium gray","dark-gray":"Dark gray"};
// Older clients and existing account/local preferences may still send these three
// retired keys. Keep the closest hue wherever possible; if it collides with an
// explicitly chosen canonical color, move only the legacy selection.
const LEGACY_COVERAGE_COLORS={cyan:["teal","blue"],lime:["emerald","gold"],purple:["violet","magenta"]} as const satisfies Record<string,readonly [CoverageColor,CoverageColor]>;
type LegacyCoverageColor=keyof typeof LEGACY_COVERAGE_COLORS;
type StoredCoverageChoice=CoverageChoice|LegacyCoverageColor;
export function isCoverageColor(value:unknown):value is CoverageColor{return typeof value==="string"&&(COVERAGE_COLORS as readonly string[]).includes(value);}
const isLegacyColor=(value:unknown):value is LegacyCoverageColor=>typeof value==="string"&&Object.hasOwn(LEGACY_COVERAGE_COLORS,value);
const isCoverageChoice=(value:unknown):value is StoredCoverageChoice=>value==="default"||isCoverageColor(value)||isLegacyColor(value);
export function resolveCoverageColor(lane:CoverageLane,choice:StoredCoverageChoice):CoverageColor {
 return choice==="default"?(lane==="commentary"?"blue":"slate"):isLegacyColor(choice)?LEGACY_COVERAGE_COLORS[choice][0]:choice;
}
const canonicalChoice=(choice:StoredCoverageChoice):CoverageChoice=>isLegacyColor(choice)?LEGACY_COVERAGE_COLORS[choice][0]:choice;
function normalizeChoices(originalCommentary:StoredCoverageChoice,originalTranslation:StoredCoverageChoice):[CoverageChoice,CoverageChoice] {
 let commentaryColor=canonicalChoice(originalCommentary),translationColor=canonicalChoice(originalTranslation);
 if(resolveCoverageColor("commentary",commentaryColor)===resolveCoverageColor("translation",translationColor)){
  if(isLegacyColor(originalCommentary)&&!isLegacyColor(originalTranslation))commentaryColor=LEGACY_COVERAGE_COLORS[originalCommentary][1];
  else if(isLegacyColor(originalTranslation)&&originalTranslation!==originalCommentary)translationColor=LEGACY_COVERAGE_COLORS[originalTranslation][1];
  else translationColor=COVERAGE_COLORS.find(color=>color!==resolveCoverageColor("commentary",commentaryColor))!;
 }
 return [commentaryColor,translationColor];
}
export function readCoverage(value:unknown):ReaderCoveragePrefs {
 const r=value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const [commentaryColor,translationColor]=normalizeChoices(
  isCoverageChoice(r.commentaryColor)?r.commentaryColor:DEFAULT_COVERAGE.commentaryColor,
  isCoverageChoice(r.translationColor)?r.translationColor:DEFAULT_COVERAGE.translationColor);
 return {showCommentary:typeof r.showCommentary==="boolean"?r.showCommentary:DEFAULT_COVERAGE.showCommentary,
  showTranslation:typeof r.showTranslation==="boolean"?r.showTranslation:DEFAULT_COVERAGE.showTranslation,
  commentaryColor,translationColor};
}
export function parseCoverage(value:unknown):ReaderCoveragePrefs|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>,keys=Object.keys(DEFAULT_COVERAGE);
 if(Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||typeof r.showCommentary!=="boolean"||typeof r.showTranslation!=="boolean"||!isCoverageChoice(r.commentaryColor)||!isCoverageChoice(r.translationColor))return null;
 const sameColor=resolveCoverageColor("commentary",r.commentaryColor)===resolveCoverageColor("translation",r.translationColor);
 // Reject duplicate native choices; a distinct pair of valid legacy choices
 // may now converge on one hue and is migrated to two distinct visible choices.
 if(sameColor&&(r.commentaryColor===r.translationColor||(!isLegacyColor(r.commentaryColor)&&!isLegacyColor(r.translationColor))))return null;
 return readCoverage(r);
}
/** A single click swaps lanes when the resolved color was already assigned. */
export function chooseCoverageColor(prefs:ReaderCoveragePrefs,lane:CoverageLane,choice:CoverageChoice):ReaderCoveragePrefs{
 const commentary=resolveCoverageColor("commentary",prefs.commentaryColor),translation=resolveCoverageColor("translation",prefs.translationColor);
 const chosen=resolveCoverageColor(lane,choice);
 if(lane==="commentary")return {...prefs,commentaryColor:choice,translationColor:translation===chosen?(commentary==="slate"?"default":commentary):prefs.translationColor};
 return {...prefs,translationColor:choice,commentaryColor:commentary===chosen?(translation==="blue"?"default":translation):prefs.commentaryColor};
}

export type VerseAttention={unreadIds:readonly number[];unresolved:boolean};
export type VerseCoverageRow={verseId:number;edited:boolean;commentaryCount:number;attention?:VerseAttention};
export function decodeReaderReceiptIds(value:unknown,limit=10000):number[]|null {
 if(!Array.isArray(value)||value.length>limit||value.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(value).size!==value.length)return null;
 return value;
}
export function decodeReaderUnreadRows(value:unknown):number[]|null {
 if(!Array.isArray(value)||value.some(row=>!row||typeof row!=="object"||Array.isArray(row)))return null;
 return decodeReaderReceiptIds(value.map(row=>row.commentary_id));
}
export function readerAttentionState(attention:VerseAttention|undefined,confirmed:ReadonlySet<number>){
 const unread=attention?.unreadIds.some(id=>!confirmed.has(id))??false;
 const unresolved=attention?.unresolved??false;
 const marker=unresolved?"review":unread?"new":null;
 const label=[...(unread?["New collaborator commentary"]:[]),...(unresolved?["Unresolved replies"]:[])].join("; ");
 return {unread,unresolved,marker,label};
}
export type ChapterCoverage=Record<string,VerseCoverageRow>;
export type TranslationCoverageChange={project:string;verseId:number;edited:boolean};
export const TRANSLATION_COVERAGE_CHANGED="drashx-project-translation-coverage";
export function announceTranslationCoverage(change?:TranslationCoverageChange){
 if(change&&typeof window!=="undefined")window.dispatchEvent(new CustomEvent(TRANSLATION_COVERAGE_CHANGED,{detail:change}));
}
