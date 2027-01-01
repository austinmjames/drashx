import {canonicalLanguageTag,languageDirection,languageName} from "./language-availability";
import {escapePrint,type PrintBlock,type PrintSection} from "./project-export-content";
import {exportCreditLabel} from "./export-credits";
import type {ExportOptions} from "./project-export-options";
export type SectionExportItem={title:string;trail:string[];language:string;direction:"rtl"|"ltr";original:string;translations:{language:string;body:string}[]};
export type SectionExport={title:string;license:string;attribution:string;sourceUrl:string;items:SectionExportItem[]};
export function decodeSectionExport(value:unknown):SectionExport|null{
 if(!value||typeof value!=="object")return null;
 const row=value as Partial<SectionExport>;
 if(typeof row.title!=="string"||row.title.length>4000||!["public-domain","cc-by-4.0"].includes(String(row.license))||typeof row.attribution!=="string"||!row.attribution.trim()||row.attribution.length>4000||typeof row.sourceUrl!=="string"||row.sourceUrl.length>2000||!Array.isArray(row.items)||row.items.length>100)return null;
 const items:SectionExportItem[]=[];
 let bytes=0;
 for(const item of row.items){
  const lang=canonicalLanguageTag(item?.language);
  if(!lang||typeof item.title!=="string"||item.title.length>1000||!Array.isArray(item.trail)||item.trail.length>100||!item.trail.every(x=>typeof x==="string"&&x.length<=1000)||!["ltr","rtl"].includes(item.direction)||typeof item.original!=="string"||!item.original.trim()||!Array.isArray(item.translations)||item.translations.length>20)return null;
  bytes+=new TextEncoder().encode(item.original+item.trail.join("\n")).length;
  const translations=[];
  for(const text of item.translations){
   const code=canonicalLanguageTag(text?.language);if(!code||typeof text.body!=="string"||!text.body.trim())return null;
   bytes+=new TextEncoder().encode(text.body).length;translations.push({language:code,body:text.body});
  }
  if(bytes>200000)return null;
  items.push({...item,language:lang,translations});
 }
 return {title:row.title,license:row.license!,attribution:row.attribution,sourceUrl:row.sourceUrl,items};
}
const supported=/^[\p{Script=Latin}\p{Script=Hebrew}\p{Script=Greek}\p{Script=Arabic}\p{Script=Common}\p{Script=Inherited}\s]*$/u;
/** Deliberately do not mint a PDF with unverified glyphs. Future scripts need
 * a licensed embedded font and proof before their corpus is activated. */
export function sectionExportFontCoverage(data:SectionExport,options:ExportOptions){
 const values=[data.title,data.attribution,data.sourceUrl,options.fields.title,...(options.credits??[]).map(c=>exportCreditLabel(c)+": "+c.name),...data.items.flatMap(i=>[...i.trail,i.original,...i.translations.map(t=>t.body)])];
 return values.every(text=>supported.test(text));
}
function blocksForText(body:string,language:string,stored?:"rtl"|"ltr"):PrintBlock[]{
 const dir=languageDirection(language,stored);
 const split=new Intl.Segmenter(undefined,{granularity:"grapheme"});
 const blocks:PrintBlock[]=[];
 // The existing PDF compositor paginates blocks, not arbitrarily long
 // paragraphs. Break on whitespace where possible and never within graphemes.
 for(const paragraph of body.split(/\n\s*\n/gu)){
  if(!paragraph.trim())continue;
  const graphemes=Array.from(split.segment(paragraph),x=>x.segment);
  let start=0;
  while(start<graphemes.length){
   let end=Math.min(start+500,graphemes.length);
   if(end<graphemes.length)for(let candidate=end;candidate>start+250;candidate--)if(/\s/u.test(graphemes[candidate-1])){end=candidate;break;}
   const text=graphemes.slice(start,end).join("");
   blocks.push({html:`<p lang="${escapePrint(language)}" dir="${dir}" class="original">${escapePrint(text).replaceAll("\n","<br>")}</p>`,notes:[]});
   start=end;
  }
 }
 return blocks;
}
export function sectionTranslationPrint(data:SectionExport,options:ExportOptions):PrintSection[]{
 const title=options.fields.title||data.title;
 const titleBlocks:PrintBlock[]=[{html:`<h1>${escapePrint(title)}</h1><p>${escapePrint(data.title)}</p>`,notes:[]},
  ...(options.credits??[]).map(c=>({html:`<p>${escapePrint(exportCreditLabel(c)+": "+c.name)}</p>`,notes:[]})),
  {html:`<p>${escapePrint(data.attribution)} · ${escapePrint(data.license)} · ${escapePrint(data.sourceUrl)}</p>`,notes:[]}];
 const body:PrintBlock[]=data.items.flatMap(i=>[
  {html:`<h2>${escapePrint(i.trail.join(" › "))}</h2>`,notes:[]},
  {html:`<h3>${escapePrint(languageName(i.language))} · Original</h3>`,notes:[]},
  ...blocksForText(i.original,i.language,i.direction),
  ...(i.translations.length?i.translations.flatMap(t=>[{html:`<h3>${escapePrint(languageName(t.language))} · Project translation</h3>`,notes:[]},...blocksForText(t.body,t.language)]):[{html:"<p>No project translation saved for this section.</p>",notes:[]}]),
 ]);
 return [{title,opening:"title",folio:"none",startOnRecto:true,blocks:titleBlocks},{title:data.title,folio:"arabic",startOnRecto:false,blocks:body}];
}
