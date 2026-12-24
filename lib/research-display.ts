import {normalizeEntityQuery} from "./research-entities";
import {parseReference} from "./references";

/** Display-only cleanup of source separators. Stable identities and original forms stay untouched. */
export function researchNameLabel(source:string){
 const label=source.replace(/_/g," ").replace(/\bmotherInLaw\b/g,"mother-in-law").replace(/\bdaughter([12])\b/g,"daughter $1");
 return label===source?source:label.replace(/^[a-z]/,letter=>letter.toUpperCase());
}
export function normalizeResearchDisplayQuery(value:string){return normalizeEntityQuery(researchNameLabel(value));}

// STEP uses these source spellings which are not recognized by the common reader alias parser.
const sourceBookAliases:Record<string,string>={Luk:"Luke",Jud:"Jude",Sng:"Song",Amo:"Amos",Jon:"Jonah",Nam:"Nah",Oba:"Obad",Jol:"Joel"};
/** Human-friendly source numbering. Do not use these display labels for canonical links. */
export function researchReferenceLabel(source:string){
 const match=/^([1-3]?[A-Za-z]{2,6})\.(\d{1,3})\.(\d{1,3}[a-z]?)$/.exec(source);
 if(!match)return source;
 const book=parseReference(sourceBookAliases[match[1]]??match[1]);
 return book?book.title+" "+match[2]+":"+match[3]:source;
}
