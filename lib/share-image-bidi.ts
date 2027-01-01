import bidiFactory from "bidi-js";

const bidi=bidiFactory();
const segmenter=new Intl.Segmenter(undefined,{granularity:"grapheme"});
/** Only the raster renderer needs visual ordering. Keep public HTML and copied
 * text in logical Unicode order. The Unicode Bidi algorithm is handled by
 * pinned MIT bidi-js (https://github.com/lojjic/bidi-js); preserve the original
 * grapheme cluster instead of reversing combining points or emoji joiners. */
export function shareImageTitleLines(logical:string,maxPerLine=20):{lines:string[];rtl:boolean}{
 const chunks=[...segmenter.segment(logical)];
 const levels=bidi.getEmbeddingLevels(logical);
 const rtl=(levels.paragraphs[0]?.level??0)%2===1;
 const map=new Map<number,number>();
 chunks.forEach((g,k)=>{for(let i=g.index;i<g.index+g.segment.length;i++)map.set(i,k)});
 const lines:string[]=[];
 let cursor=0;
 while(cursor<chunks.length){
  let stop=Math.min(chunks.length,cursor+maxPerLine);
  if(stop<chunks.length){
   for(let i=stop-1;i>cursor+Math.floor(maxPerLine/2);i--){if(/\s/u.test(chunks[i].segment)){stop=i;break;}}
  }
  const first=chunks[cursor].index,last=chunks[stop-1].index+chunks[stop-1].segment.length-1;
  const ordered=bidi.getReorderedIndices(logical,levels,first,last);
  const mirrored=bidi.getMirroredCharactersMap(logical,levels.levels,first,last);
  const seen=new Set<number>();let visual="";
  for(const j of ordered){const k=map.get(j);if(k===undefined||k<cursor||k>=stop||seen.has(k))continue;seen.add(k);const g=chunks[k];let cluster="";for(let offset=0;offset<g.segment.length;offset++)cluster+=mirrored.get(g.index+offset)??g.segment[offset];visual+=cluster;}
  if(visual.trim())lines.push(visual.trim());
  cursor=stop;while(cursor<chunks.length&&/\s/u.test(chunks[cursor].segment))cursor++;
 }
 return{lines,rtl};
}
/** The card renderer joins Arabic letters itself, so each word goes back to reading order. The words keep the visual order
 * `shareImageTitleLines` gave them, because the renderer places words from left to right. Arabic-Indic and Persian
 * numeral runs are already ordered by bidi; do not reverse them or punctuation. */
export const shapedArabic=(visual:string)=>visual.replace(/(?=\p{L})\p{Script=Arabic}(?:(?=\p{L})\p{Script=Arabic}|\p{M})*/gu,word=>[...segmenter.segment(word)].map(part=>part.segment).reverse().join(""));
