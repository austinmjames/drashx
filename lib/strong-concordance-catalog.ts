import "server-only";
import { readLexemeCatalog, readFormCatalog, type CatalogLexeme } from "./read-concordance-catalog";
import { normalizeStrongId } from "./strongs-lookup";
import { prepareConcordanceSearch, searchPreparedConcordance, type ConcordanceLanguage } from "./strong-concordance-search";
import type { ConcordanceDictionaryEntry, ConcordanceLexicalResult } from "./strong-concordance";

const keyFor = (id:string,lemma:string)=>id+"\u0000"+lemma;
let lexemes:CatalogLexeme[]|undefined;
let byId:Map<string,CatalogLexeme[]>|undefined;
let prepared:ReturnType<typeof prepareConcordanceSearch>|undefined;
function entries(){return lexemes??=readLexemeCatalog().entries;}
function dictionaryIndex(){
  if (!byId) {
    const map=new Map<string,CatalogLexeme[]>();
    for(const entry of entries()){
      const group=map.get(entry.id)??[];
      group.push(entry);map.set(entry.id,group);
    }
    byId=map;
  }
  return byId;
}
function searchIndex(){
  if (!prepared) {
    const forms=new Map<string,string[]>();
    for(const [id,lemma,values] of [...readFormCatalog("he").forms,...readFormCatalog("grc").forms])forms.set(keyFor(id,lemma),values);
    prepared=prepareConcordanceSearch(entries().map(entry=>({...entry,forms:forms.get(keyFor(entry.id,entry.lemma))??[]})));
  }
  return prepared;
}
const dictionaryEntry = (entry:CatalogLexeme):ConcordanceDictionaryEntry => ({
  id:entry.id,language:entry.language,lemma:entry.lemma,transliteration:entry.transliteration,gloss:entry.gloss,definition:entry.definition??null,
});
export function concordanceDictionary(raw:unknown):ConcordanceDictionaryEntry[]{
  const id=normalizeStrongId(raw);
  // Direct lookup keeps the existing token-index path usable even if the
  // optional lexical catalog fails; generalized search reports unavailable.
  try{return id?(dictionaryIndex().get(id)??[]).map(dictionaryEntry):[];}catch{return [];}
}
/** Return only the compact display fields for at most 20 ranked results. The
 * dictionary and morphological form index are never sent to the browser. */
export function findConcordanceLexemes(raw:unknown,language?:ConcordanceLanguage):ConcordanceLexicalResult[]{
  return searchPreparedConcordance(searchIndex(),raw,language,20).map(({entry,reason})=>({
    id:entry.id,language:entry.language,lemma:entry.lemma,transliteration:entry.transliteration,
    gloss:entry.gloss,reason,
  }));
}
