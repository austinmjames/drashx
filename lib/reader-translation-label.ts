/** Translation badges identify the selected edition without replacing its full name. */
export type ReaderTranslationIdentity={title:string;slug?:string;abbreviation?:string|null;editionYear?:number|null};
const builtIn:Record<string,string>={
 "web":"WEB","jps-1917":"JPS 1917","asv-1901":"ASV","dxt-2026":"DXT","kjv":"KJV","kjv-1769":"KJV",
};
function standardTitle(title:string){
 if(/^(World English Bible|WEB)(\b|$)/i.test(title))return "WEB";
 if(/^(JPS 1917|The Holy Scriptures: A New Translation \(JPS 1917\))$/i.test(title))return "JPS 1917";
 if(/^American Standard Version\b|^ASV\b/i.test(title))return "ASV";
 if(/^DrashX Translation \(DXT 2026\)|^DXT 2026$/i.test(title))return "DXT";
 if(/^King James Version\b|^KJV\b/i.test(title))return "KJV";
 return undefined;
}
export function readerTranslationBadge(identity:ReaderTranslationIdentity,custom=false){
 const title=identity.title.trim(),short=identity.abbreviation?.trim()||(!custom?(identity.slug?builtIn[identity.slug]:undefined)??standardTitle(title):undefined);
 const graphemes=Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(title),x=>x.segment);
 const compact=short|| (graphemes.length>5?graphemes.slice(0,5).join("").trimEnd()+"…":title);
 return {compact:[compact,identity.editionYear?String(identity.editionYear):""].filter(Boolean).join(" "),title:[title,identity.abbreviation&&identity.abbreviation!==title?identity.abbreviation:"",identity.editionYear?String(identity.editionYear):""].filter(Boolean).join(" · ")};
}
