import {ImageResponse} from "next/og";
import {DX_PATH} from "@/app/components/dx-monogram";
import {clipShareText,publicWorkShareTitle,publicWorkExcerpt} from "@/lib/public-work-sharing";
import {shareImageTitleLines} from "@/lib/share-image-bidi";
import {rasterShareText,shareCardFonts,shareCardFontFamily} from "@/lib/share-card-fonts";
import type {WorkKind} from "@/lib/public-work-publication";

// Match the neutral, branded identity cards. A link-only snapshot is not a
// license to transmit text to another service: only local fonts and glyphs.
export const cardColors={ink:"#20252d",muted:"#555d66",canvas:"#f7f8f9",line:"#d1d5da"};
const {ink,muted,canvas,line}=cardColors;
export const publicWorkCardHeaders={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});

// Satori shapes Arabic runs in logical order. The shared bidi helper orders
// mixed-script runs and preserves combining marks; undo only the reversal of
// contiguous Arabic text for the raster shaper (same as identity cards).
function shapedArabic(text:string){
 return text.replace(/\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*(?: +\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*)*/gu,run=>Array.from(graphemes.segment(run),part=>part.segment).reverse().join(""));
}
export function textBlock(value:string,max:number,perLine:number,maxLines:number,size:number,color:string,weight:number,width=1000){
 const logical=rasterShareText(clipShareText(value,max));
 if(!logical)return null;
 const model=shareImageTitleLines(logical,perLine);
 const lines=model.lines.slice(0,maxLines);
 if(model.lines.length>maxLines)lines[lines.length-1]=model.rtl?"…"+lines.at(-1):lines.at(-1)+"…";
 // Bound worst-case rendered width (including all-wide Latin, CJK replacement,
 // numbers and RTL glyphs). Keep a margin even for font fallback metrics.
 const widest=Math.max(1,...lines.map(part=>Array.from(graphemes.segment(part),({segment})=>/\s/u.test(segment)?.35:/[MW@ＷＭ�]/u.test(segment)?1:/[A-Z\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Greek}]/u.test(segment)?.85:.67).reduce((a,b)=>a+b,0)));
 const fontSize=Math.min(size,Math.floor(width/widest));
 return <div style={{display:"flex",flexDirection:"column",alignItems:model.rtl?"flex-end":"flex-start",fontSize,lineHeight:1.14,fontWeight:weight,color,width:"100%"}}>{lines.map((part,i)=><div key={i} style={{display:"flex",whiteSpace:"nowrap"}}>{shapedArabic(part)}</div>)}</div>;
}

export function publicWorkPreviewImage(kind:WorkKind,title:string,reference:string,body=""){
 const heading=publicWorkShareTitle(kind,title,reference);
 const label=kind==="commentary"?"Commentary":"Article";
 const titleRepeatsReference=kind==="commentary"&&(!title.trim()||title.trim()===`Commentary on ${reference}`);
 return new ImageResponse(
  <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",padding:"52px 76px",background:canvas,color:ink,fontFamily:shareCardFontFamily,justifyContent:"space-between"}}>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
    <svg viewBox="0 0 1024 700" width={108} height={74} fill={ink}><path d={DX_PATH}/></svg>
    <div style={{display:"flex",border:`2px solid ${line}`,borderRadius:28,padding:"10px 22px",fontSize:30,color:muted}}>{label}</div>
   </div>
   <div style={{display:"flex",flexDirection:"column",gap:14,width:"100%"}}>
    {kind==="commentary"&&reference?textBlock("A deeper look at "+reference,64,40,2,titleRepeatsReference?52:40,titleRepeatsReference?ink:muted,600):null}
    {!titleRepeatsReference&&textBlock(heading,72,36,2,52,ink,700)}
    {textBlock(publicWorkExcerpt(body,122),122,48,3,31,muted,400)}
   </div>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderTop:`2px solid ${line}`,paddingTop:22,fontSize:29,color:muted}}><div style={{display:"flex"}}>{`Read the full ${label.toLowerCase()} on DrashX`}</div><div style={{fontWeight:700,color:ink}}>drashx.com</div></div>
  </div>,{width:1200,height:630,fonts:shareCardFonts(),headers:publicWorkCardHeaders})
}
