import {alignTranslations,type AlignedCell} from "./parallel-alignment";
import {originalNamedTranslationLabel,positiveNamedId,fullNamedTranslationLabel,compactNamedTranslationLabel,type NamedProjectTranslation} from "./named-project-translations";
import type {PublicTranslationChoice} from "./public-translation-choice";
import type {ProjectTranslationBase} from "./project-translation-base";

export type NamedComparisonCell={status:"edited"|"unedited"|"missing";source?:string;difference?:"same"|"different"};
type VerseInput={osisId:string;number:number;translation:string;hasProjectVerse:boolean;edited?:string};

/** Scope the comparison preference by immutable project/work/edition identity, never a mutable label.
 * The source slug identifies the pinned public edition version (not a reader override). */
export function namedComparisonChoice(projectId:number,workId:number,workSlug:string,base:ProjectTranslationBase|undefined,edition:NamedProjectTranslation|undefined):PublicTranslationChoice|undefined{
 if(!edition||!edition.consistent||!edition.name||!positiveNamedId(projectId)||!positiveNamedId(workId)||!edition.editionId||edition.workId!==workId||edition.workSlug!==workSlug||edition.baseEdition!==base)return;
 const sourceTitle=originalNamedTranslationLabel(edition),workingTitle=fullNamedTranslationLabel(edition),compactWorkingTitle=compactNamedTranslationLabel(edition);
 return {slug:`named-${projectId}-${workId}-${edition.editionId}-${edition.originalSlug}`,title:`${workingTitle} ↔ ${sourceTitle}`,...(workingTitle!==compactWorkingTitle?{compactTitle:`${compactWorkingTitle} ↔ ${sourceTitle}`,compactWorkingTitle}:{}),kind:"named-base",workingTitle,sourceTitle,category:edition.workTitle};
}
const text=(cell:AlignedCell|undefined)=>cell?.status==="present"&&cell.segments.length===1?cell.segments[0].text:undefined;

/** Already-authorized, one exact canonical book chapter. Never guess a missing or
 * ambiguous mapping or fall back to a different edition or category. */
export function namedComparisonCells(osis:string,chapter:number,verses:VerseInput[]):Map<string,NamedComparisonCell>{
 const cells=new Map<string,NamedComparisonCell>();
 const valid=verses.filter(v=>v.osisId===`${osis}.${chapter}.${v.number}`&&Number.isSafeInteger(v.number)&&v.number>0&&v.number<10000);
 const duplicate=new Set(valid.filter((v,i)=>valid.findIndex(x=>x.number===v.number)!==i).map(v=>v.number));
 const unique=valid.filter(v=>!duplicate.has(v.number));
 const address=(v:VerseInput)=>`${chapter}:${v.number}`;
 const aligned=alignTranslations([
   {id:"base",label:"Original source",rows:unique.map(v=>({address:address(v),text:v.translation}))},
   {id:"working",label:"Edited edition",rows:unique.filter(v=>v.hasProjectVerse&&v.edited!==undefined).map(v=>({address:address(v),text:v.edited!}))}
 ],{spine:unique.map(address)});
 for(const row of aligned.rows){
   const verse=unique.find(v=>v.number===row.verse)!;
   const source=text(row.cells.base),working=text(row.cells.working);
   if(!verse.hasProjectVerse||verse.edited!==undefined&&!working)cells.set(verse.osisId,{status:"missing",source});
   else if(working!==undefined)cells.set(verse.osisId,{status:"edited",source,...(source!==undefined?{difference:source===working?"same":"different"}:{})});
   else cells.set(verse.osisId,source!==undefined?{status:"unedited",source,difference:"same"}:{status:"missing"});
 }
 return cells;
}
