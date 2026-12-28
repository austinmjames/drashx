import {ImageResponse} from "next/og";
import {DX_PATH} from "@/app/components/dx-monogram";
import {clipShareText,publicWorkShareTitle,publicWorkExcerpt} from "@/lib/public-work-sharing";
import {shareImageTitleLines} from "@/lib/share-image-bidi";
import type {WorkKind} from "@/lib/public-work-publication";

// Share artwork uses the same approved static Material 3 light palette as home-v3.
// ImageResponse renders outside the application CSS tree; no private source data.
const palette={canvas:"#faf9ff",ink:"#191b23",primary:"#285da8",container:"#dce9ff",secondary:"#424754"} as const;

export function publicWorkPreviewImage(kind:WorkKind,title:string,reference:string,body=""){
 const original=publicWorkShareTitle(kind,title,reference);
 const mixedRtl=/[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(original);
 const heading=clipShareText(original,mixedRtl?62:68);
 const excerpt=publicWorkExcerpt(body,108);
 const excerptRtl=/[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(excerpt)?shareImageTitleLines(excerpt,34):null;
 const rtlTitle=mixedRtl?shareImageTitleLines(heading,30):null;
 const label=kind==="commentary"?"Commentary":"Article";
 const titleRepeatsReference=kind==="commentary"&&(!title.trim()||title.trim()===`Commentary on ${reference}`);
 return new ImageResponse(
  <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",padding:"48px 64px",background:palette.canvas,color:palette.ink,borderTop:"12px solid "+palette.primary,justifyContent:"space-between"}}>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
    <div style={{display:"flex",alignItems:"center",gap:24}}>
     <svg viewBox="0 0 1024 700" width={112} height={77} fill={palette.ink}><path d={DX_PATH}/></svg>
     <div style={{fontWeight:700,fontSize:40}}>DrashX</div>
    </div>
    <div style={{display:"flex",alignItems:"center",gap:15,color:palette.primary,background:palette.container,borderRadius:32,padding:"16px 24px",fontWeight:700,fontSize:36}}>
     <svg width={42} height={42} viewBox="0 0 24 24" fill="none" stroke={palette.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {kind==="commentary"?<path d="M6 3h9l4 4v13H5V3zM14 3v5h5M8 11h7M8 15h5M16 17l4-4 2 2-4 4-3 1z"/>:<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 11h8M8 15h8M8 18h5"/>}
     </svg>
     <div>{label}</div>
    </div>
   </div>
   <div style={{display:"flex",flexDirection:"column",gap:12,minWidth:0}}>
    {kind==="commentary"&&reference?<div style={{display:"flex",fontSize:44,color:palette.primary,fontWeight:700,lineHeight:1.1}}>A deeper look at {clipShareText(reference,56)}</div>:null}
    {!titleRepeatsReference&&(rtlTitle?<div style={{display:"flex",flexDirection:"column",alignItems:rtlTitle.rtl?"flex-end":"flex-start",fontSize:44,lineHeight:1.12,fontWeight:700}}>{rtlTitle.lines.map((line,i)=><div key={i} style={{whiteSpace:"nowrap"}}>{line}</div>)}</div>:<div style={{fontSize:heading.length>58?44:52,fontWeight:700,lineHeight:1.08,wordBreak:"break-word"}}>{heading}</div>)}
    {excerpt&&(excerptRtl?<div style={{display:"flex",flexDirection:"column",alignItems:excerptRtl.rtl?"flex-end":"flex-start",fontSize:29,lineHeight:1.18,color:palette.secondary}}>{excerptRtl.lines.map((line,i)=><div key={i} style={{whiteSpace:"nowrap"}}>{line}</div>)}</div>:<div style={{fontSize:32,lineHeight:1.2,color:palette.secondary,wordBreak:"break-word"}}>{excerpt}</div>)}
   </div>
   <div style={{display:"flex",fontSize:29,color:palette.secondary}}>Read the full {label.toLowerCase()} on DrashX.com →</div>
  </div>,{width:1200,height:630,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}})
}
