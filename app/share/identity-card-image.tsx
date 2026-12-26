import { ImageResponse } from "next/og";
import { DX_PATH } from "@/app/components/dx-monogram";
import { badgeLetter, badgePaint, badgeSvg } from "@/app/components/project-badge";
import { automaticProjectBadge } from "@/lib/project-badge";
import { avatarSvg } from "@/lib/avatar-svg";
import { clipShareText } from "@/lib/public-work-sharing";
import { shareImageTitleLines } from "@/lib/share-image-bidi";
import { homeShareHeading, homeShareSubheading, type IdentityShare } from "@/lib/public-identity-share";
import sharp from "sharp";
import {rasterShareText,shareCardFonts,shareCardFontFamily} from "@/lib/share-card-fonts";

// Deliberately neutral, light artwork (not app theme state). Same composition and
// actual DX monogram for every identity. User-selected approved artwork may be colored.
const ink="#20252d", muted="#555d66", canvas="#f7f8f9", line="#d1d5da";
const size=204;
const count=(text:string)=>Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(text)).length;
const safeHeaders={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
async function photo(share:IdentityShare){
  try{
    const source=share.avatar?Buffer.from(avatarSvg(share.avatar)):share.photo?Buffer.from(share.photo.split(",")[1],"base64"):null;
    if(!source||(!share.avatar&&(source.subarray(0,4).toString()!=="RIFF"||source.subarray(8,12).toString()!=="WEBP")))return null;
    const png=await sharp(source,{limitInputPixels:4_000_000}).resize(size,size,{fit:"cover"}).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  }catch{return null;}
}
async function artwork(share:IdentityShare){
  if(share.kind==="project"){
    const style=share.badge??automaticProjectBadge(share.title),paint=badgePaint(style,ink,canvas),letter=badgeLetter(style);
    return <div style={{display:"flex",position:"relative",width:size,height:size,flexShrink:0,alignItems:"center",justifyContent:"center"}}>{badgeSvg(style,paint.line,size,1.4,false,paint.background)}{style.symbol==="letter"&&<div style={{position:"absolute",display:"flex",justifyContent:"center",alignItems:"center",left:0,top:size*letter.middle-48,width:size,height:96,fontSize:Math.round(size*letter.size),fontWeight:700,color:paint.line}}>{rasterShareText(style.letter??"")}</div>}</div>;
  }
  const url=await photo(share);
  // Rasterized public avatar or photo only. Never fetch a caller-provided URL.
  // eslint-disable-next-line @next/next/no-img-element
  if(url)return <img src={url} width={size} height={size} style={{borderRadius:size/2,flexShrink:0}} alt=""/>;
  return <div style={{display:"flex",width:size,height:size,flexShrink:0,borderRadius:size/2,background:"#e6e8eb",alignItems:"center",justifyContent:"center"}}><svg width="105" height="105" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg></div>;
}
// Satori shapes connected Arabic text itself. The shared visual-order helper
// is needed for Hebrew but Arabic shaping needs its contiguous run in logical
// order; retain visual positioning of runs within mixed-script titles.
const shapedArabic=(text:string)=>text.replace(/\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*(?: +\p{Script=Arabic}[\p{Script=Arabic}\p{M}]*)*/gu,run=>Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(run),part=>part.segment).reverse().join(""));
function headline(value:string){
  // Bounded grapheme lines preserve diacritics and emoji clusters; use existing
  // bidi helper for Satori, whose renderer does not apply the browser's bidi algorithm.
  const text=rasterShareText(clipShareText(value,54)),n=count(text);
  const lines=shareImageTitleLines(text,n>25?21:18);
  const widest=Math.max(1,...lines.lines.map(part=>Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(part),({segment})=>/\s/u.test(segment)?.35:/[MW@ＷＭ�]/u.test(segment)?1:/[A-Z\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Greek}]/u.test(segment)?.8:.65).reduce((a,b)=>a+b,0)));
  const fontSize=Math.min(n>40?53:n>25?61:74,Math.floor(755/widest),lines.lines.length>3?44:74);
  return <div style={{display:"flex",flexDirection:"column",alignItems:lines.rtl?"flex-end":"flex-start",fontSize,lineHeight:1.14,fontWeight:700,width:790}}>{lines.lines.map((part,i)=><div key={i} style={{display:"flex",whiteSpace:"nowrap"}}>{shapedArabic(part)}</div>)}</div>;
}
export async function identityCardImage(share:IdentityShare|null=null,restricted=false){
  const summary=share?clipShareText(share.kind==="profile"?share.detail:share.description,56):homeShareSubheading;
  const art=share?await artwork(share):null;
  const summaryLines=shareImageTitleLines(rasterShareText(summary),share?32:70);
  return new ImageResponse(<div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:"60px 76px",background:canvas,color:ink,fontFamily:shareCardFontFamily}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><svg viewBox="0 0 1024 700" width="108" height="74" fill={ink}><path d={DX_PATH}/></svg>{share&&<div style={{display:"flex",border:`2px solid ${line}`,borderRadius:28,padding:"10px 22px",fontSize:30,color:muted}}>{share.kind==="profile"?"Public profile":"Public project"}</div>}</div>
    {share?<div style={{display:"flex",alignItems:"center",gap:38}}>{art}<div style={{display:"flex",flexDirection:"column",gap:18,width:790}}>{headline(share.title)}<div style={{display:"flex",flexDirection:"column",alignItems:summaryLines.rtl?"flex-end":"flex-start",fontSize:34,color:muted,lineHeight:1.2}}>{summaryLines.lines.map((part,i)=><div key={i} style={{display:"flex"}}>{shapedArabic(part)}</div>)}</div></div></div>:<div style={{display:"flex",flexDirection:"column",gap:26}}><div style={{display:"flex",flexDirection:"column",fontSize:81,lineHeight:1.07,fontWeight:700,letterSpacing:-2}}><div>{homeShareHeading.slice(0,19)}</div><div>{homeShareHeading.slice(20)}</div></div><div style={{display:"flex",fontSize:39,color:muted}}>{homeShareSubheading}</div></div>}
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderTop:`2px solid ${line}`,paddingTop:22,fontSize:30,color:muted}}><div>Scripture research &amp; writing</div><div style={{fontWeight:700,color:ink}}>drashx.com</div></div>
  </div>,{width:1200,height:630,fonts:shareCardFonts(),headers:safeHeaders,status:restricted&&!share?404:200});
}
