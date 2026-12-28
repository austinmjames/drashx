import { EXPANSION_COLLECTIONS } from "@/data/scripture-collections";
import { QURAN_SURAH_LOOKUP } from "@/data/quran-surah-lookup";

const books=EXPANSION_COLLECTIONS.find(collection=>collection.id==="quran")!.books;
export const quranSurahs=books.map((book,index)=>{
  const [arabic,english,ayahs]=QURAN_SURAH_LOOKUP[index];
  return {...book,number:index+1,arabic,english,ayahs};
});
export type QuranSurah=typeof quranSurahs[number];
export const quranSurahsByOsis=new Map(quranSurahs.map(row=>[row.osis,row]));

export function quranDigits(value:string){
  return value.replace(/[٠-٩۰-۹]/gu,digit=>String(digit.charCodeAt(0)-(digit>="۰"?0x06f0:0x0660)));
}
function key(raw:string){
  return quranDigits(raw).normalize("NFD").replace(/\p{M}/gu,"").replace(/[أإآٱ]/gu,"ا").replace(/ى/gu,"ي").replace(/ة/gu,"ه").replace(/[^\p{L}\p{N}]/gu,"").toLowerCase();
}
const prefix=/^(?:(?:al[- ]?)?qur[’'ʼ\s-]*a+n|koran|القرآن|قرآن|surah|sura|سورة)\s*[:.]?\s+/iu;
function keys(surah:QuranSurah,english:boolean){
  const title=key(surah.title);
  const withoutArticle=key(surah.title.replace(/^(?:al|an|ar|as|ash|at|ad|adh|az)-/i,""));
  const alternate=({1:["fatihah","al-fatihah","fatiha"],2:["baqara","al-baqara"],36:["yaseen","ya-seen"],55:["rahmaan","ar-rahmaan"],112:["ikhlas","ikhlaas","al-ikhlaas"]} as Record<number,string[]>)[surah.number]??[];
  return [title,withoutArticle,key(surah.arabic),...alternate.map(key),...(english?[key(surah.english),key("The "+surah.english)]:[])];
}
const aliases=(english:boolean)=>{
  const index=new Map<string,QuranSurah|null>();
  for(const surah of quranSurahs)for(const alias of keys(surah,english)){
    if(!index.has(alias))index.set(alias,surah);
    else if(index.get(alias)!==surah)index.set(alias,null);
  }
  return index;
};
const nativeAliases=aliases(false),scopedAliases=aliases(true);
function exactSurah(raw:string,english:boolean){
  return (english?scopedAliases:nativeAliases).get(key(raw))??undefined;
}

export type QuranLookup={surah:QuranSurah;verseStart:number|null;verseEnd:number|null};

/** Bare numeric addresses and translated titles are Quran-specific only when scoped.
 * Unscoped names accept Arabic and transliterated surah names, not ambiguous English Bible names. */
export function parseQuranLookup(raw:string,scoped=false):QuranLookup|null{
  let value=quranDigits(raw.trim()).replace(/[–—]/gu,"-").replace(/\p{M}/gu,"");
  let explicit=scoped;
  while(prefix.test(value)){value=value.replace(prefix,"");explicit=true;}
  const result=(surah:QuranSurah|undefined,start?:string,end?:string):QuranLookup|null=>{
    if(!surah)return null;
    const first=start==null?null:Number(start),last=end==null?first:Number(end);
    if(first!=null&&(!Number.isSafeInteger(first)||first<1||last==null||last<first||last>surah.ayahs))return null;
    return {surah,verseStart:first,verseEnd:last};
  };
  const numeric=/^(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/.exec(value);
  if(numeric)return explicit?result(quranSurahs[Number(numeric[1])-1],numeric[2],numeric[3]):null;
  const named=/^(.+?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?|\s*-\s*(\d{1,3}))?$/.exec(value);
  if(named){
    const surah=exactSurah(named[1],explicit);
    if(!surah)return null;
    if(named[3])return Number(named[2])===surah.number?result(surah,named[3],named[4]):null;
    // Named surah + one number denotes an ayah, except the canonical surah
    // number itself retains the existing chapter-opening interpretation.
    return Number(named[2])===surah.number&&!named[5]?result(surah):result(surah,named[2],named[5]);
  }
  return result(exactSurah(value,explicit));
}

export function matchingQuranSurahs(raw:string){
  const query=raw.trim().replace(prefix,"");
  if(!query)return quranSurahs;
  const direct=parseQuranLookup(raw,true);
  if(direct)return [direct.surah];
  const normalized=key(query);
  if(!normalized||/\d/u.test(normalized))return [];
  return quranSurahs.filter(surah=>keys(surah,true).some(alias=>alias.includes(normalized)));
}
