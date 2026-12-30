/** Named theme roles map to CSS variables centrally, never arbitrary user CSS. */
export const COVERAGE_COLORS=["blue","slate","crimson","orange","emerald","cyan","cobalt","purple","magenta","lime","teal","violet","gold"] as const;
export type CoverageColor=(typeof COVERAGE_COLORS)[number];
export type CoverageChoice=CoverageColor|"default";
export type CoverageLane="commentary"|"translation";
export type ReaderCoveragePrefs={
 showCommentary:boolean;showTranslation:boolean;commentaryColor:CoverageChoice;translationColor:CoverageChoice;
};
export const DEFAULT_COVERAGE:ReaderCoveragePrefs={showCommentary:true,showTranslation:true,commentaryColor:"default",translationColor:"default"};
export const COVERAGE_LABELS:Record<CoverageChoice,string>={default:"Default",blue:"Blue",slate:"Slate gray",teal:"Teal",violet:"Violet",gold:"Gold",crimson:"Crimson",orange:"Orange",emerald:"Emerald",cyan:"Cyan",cobalt:"Cobalt",purple:"Purple",magenta:"Magenta",lime:"Lime"};
export function isCoverageColor(value:unknown):value is CoverageColor{return typeof value==="string"&&(COVERAGE_COLORS as readonly string[]).includes(value);}
export function resolveCoverageColor(lane:CoverageLane,choice:CoverageChoice):CoverageColor {
 return choice==="default"?(lane==="commentary"?"blue":"slate"):choice;
}
const isCoverageChoice=(value:unknown):value is CoverageChoice=>value==="default"||isCoverageColor(value);
export function readCoverage(value:unknown):ReaderCoveragePrefs {
 const r=value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const commentaryColor=isCoverageChoice(r.commentaryColor)?r.commentaryColor:DEFAULT_COVERAGE.commentaryColor;
 const initialTranslation=isCoverageChoice(r.translationColor)?r.translationColor:DEFAULT_COVERAGE.translationColor;
 const commentary=resolveCoverageColor("commentary",commentaryColor);
 const translationColor=resolveCoverageColor("translation",initialTranslation)!==commentary?initialTranslation:COVERAGE_COLORS.find(c=>c!==commentary)!;
 return {showCommentary:typeof r.showCommentary==="boolean"?r.showCommentary:DEFAULT_COVERAGE.showCommentary,
  showTranslation:typeof r.showTranslation==="boolean"?r.showTranslation:DEFAULT_COVERAGE.showTranslation,
  commentaryColor,translationColor};
}
export function parseCoverage(value:unknown):ReaderCoveragePrefs|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>,keys=Object.keys(DEFAULT_COVERAGE);
 if(Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||typeof r.showCommentary!=="boolean"||typeof r.showTranslation!=="boolean"||!isCoverageChoice(r.commentaryColor)||!isCoverageChoice(r.translationColor)||resolveCoverageColor("commentary",r.commentaryColor)===resolveCoverageColor("translation",r.translationColor))return null;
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
