import {foldStrongNative,foldStrongLatin,foldStrongGloss,strongNativeScript,normalizeStrongTextQuery,type StrongLexicalRecord,type StrongLexicalForm} from "./strongs-search-normalization";
import type {StrongLexicalMatch,StrongLexicalSearchResult} from "./strong-concordance";
type Indexed={id:string;lemma:string;gloss:string;transliteration:string;language:"he"|"grc";native:string;roman:string;alias:string;definition:string;details:string;detailKey:string;senses:string[];detailSenses:string[]};
type Catalog={entries:Indexed[];native:Map<string,Set<string>>;roman:Map<string,Set<string>>;ambiguous:Set<string>};
export function createStrongLexiconSearch(records:Record<"he"|"grc",readonly StrongLexicalRecord[]>,attested:Record<"he"|"grc",readonly StrongLexicalForm[]>){
const cache:Partial<Record<"he"|"grc",Catalog>>={};
function catalog(lang:"he"|"grc"):Catalog{
 if(cache[lang])return cache[lang]!;
 const rows=records[lang];
 const forms=attested[lang];
 const entries=rows.map(([id,lemma,gloss,transliteration,alias,details])=>({id,lemma,gloss,transliteration,language:lang,native:foldStrongNative(lemma),roman:foldStrongLatin(transliteration),alias:foldStrongLatin(alias),definition:foldStrongGloss(gloss),details,detailKey:foldStrongGloss(details),senses:gloss.split(/[,;:()]/u).map(foldStrongGloss).filter(Boolean),detailSenses:details.split(/[,;:()]/u).map(foldStrongGloss).filter(Boolean)}));
 const native=new Map<string,Set<string>>(),roman=new Map<string,Set<string>>();
 const uniqueLemmas=new Map<string,Set<string>>();for(const entry of entries){const set=uniqueLemmas.get(entry.id)??new Set<string>();set.add(entry.native);uniqueLemmas.set(entry.id,set);}
 const ambiguous=new Set([...uniqueLemmas].filter(([,lemmas])=>lemmas.size>1).map(([id])=>id));
 const add=(map:Map<string,Set<string>>,key:string,ids:string[])=>{if(!key)return;const s=map.get(key)??new Set();for(const id of ids)s.add(id);map.set(key,s)};
 for(const [word,trans,ids] of forms){add(native,word,ids);add(roman,trans,ids);}
 return cache[lang]={entries,native,roman,ambiguous};
}

/** One bounded lookup per explicit submission. No external provider or
 * user/project data; the index is a local derived copy of credited sources. */
return function searchStrongLexicon(value:unknown):StrongLexicalSearchResult|null{
 const q=normalizeStrongTextQuery(value);
 if(!q)return null;
 const isNative=strongNativeScript(q);
 const nativeKey=foldStrongNative(q),latinKey=foldStrongLatin(q),definition=foldStrongGloss(q);
 const matches=new Map<string,{score:number;item:StrongLexicalMatch}>();
 const languages:("he"|"grc")[]=isNative?/[\p{Script=Hebrew}]/u.test(q)?["he"]:["grc"]:["he","grc"];
 for(const language of languages){
  const c=catalog(language);
  const forms=(isNative?c.native.get(nativeKey):c.roman.get(latinKey))??new Set<string>();
  for(const entry of c.entries){
   let score=Number.POSITIVE_INFINITY,matchedBy:StrongLexicalMatch["matchedBy"]="definition";
   const rank=(next:number,kind:StrongLexicalMatch["matchedBy"])=>{if(next<score){score=next;matchedBy=kind}};
   if(isNative){
    if(nativeKey&&entry.native===nativeKey)rank(0,"lemma");
    if(forms.has(entry.id)&&!c.ambiguous.has(entry.id))rank(10,"form");
    if(nativeKey.length>=2&&entry.native.startsWith(nativeKey))rank(30,"lemma");
   }else{
    if(latinKey&&(entry.roman===latinKey||entry.alias===latinKey))rank(0,"transliteration");
    if(forms.has(entry.id)&&!c.ambiguous.has(entry.id))rank(10,"form");
    if(entry.definition===definition||entry.senses.includes(definition))rank(20,"definition");
    if(definition.length>1&&(" "+entry.definition+" ").includes(" "+definition+" "))rank(entry.definition.startsWith(definition+" ")?24:30,"definition");
    if(entry.detailKey===definition||entry.detailSenses.includes(definition))rank(23,"definition");
    if(definition.length>1&&(" "+entry.detailKey+" ").includes(" "+definition+" "))rank(32,"definition");
    if(latinKey.length>=3&&(entry.roman.startsWith(latinKey)||entry.alias.startsWith(latinKey)))rank(35,"transliteration");
    const words=definition.split(" ").filter(Boolean);
    if(words.length>1&&words.every(word=>(" "+entry.definition+" "+entry.detailKey+" ").includes(" "+word+" ")))rank(40,"definition");
    if(definition.length>=3&&words.length===1&&entry.definition.split(" ").some(word=>word.startsWith(definition)))rank(50,"definition");
   }
   if(!Number.isFinite(score))continue;
   const {id,lemma,gloss,transliteration,details}=entry;
   const item={id,lemma,gloss,transliteration,details,language,matchedBy};
   const previous=matches.get(id);
   if(!previous||score<previous.score||(score===previous.score&&gloss.length<previous.item.gloss.length))matches.set(id,{score,item});
  }
 }
 const ranked=[...matches.values()].sort((a,b)=>a.score-b.score||a.item.gloss.length-b.item.gloss.length||a.item.language.localeCompare(b.item.language)||Number(a.item.id.slice(1))-Number(b.item.id.slice(1)));
 return {query:q,matches:ranked.slice(0,30).map(x=>x.item),total:ranked.length};
}
}
