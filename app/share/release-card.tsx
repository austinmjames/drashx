import { ImageResponse } from "next/og";
import { DX_PATH } from "@/app/components/dx-monogram";

export function releaseCard(title:string,detail:string,version?:string){
 return new ImageResponse(
  <div style={{display:"flex",height:"100%",width:"100%",flexDirection:"column",justifyContent:"space-between",padding:"64px 76px",background:"#f5f5f4",color:"#202124"}}>
   <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
    <svg viewBox="0 0 1024 700" width={108} height={74} fill="#202124"><path d={DX_PATH}/></svg>
    <div style={{display:"flex",border:"2px solid #c6c7c9",borderRadius:30,padding:"10px 24px",fontSize:30}}>{version??"Release notes"}</div>
   </div>
   <div style={{display:"flex",flexDirection:"column",gap:20}}>
    <div style={{fontSize:title.length>55?56:72,lineHeight:1.12,fontWeight:700,wordBreak:"break-word"}}>{title}</div>
    <div style={{fontSize:34,color:"#54565a"}}>{detail}</div>
   </div>
   <div style={{fontSize:29,color:"#54565a"}}>DrashX · Research. Collaborate. Create.</div>
  </div>,{width:1200,height:630}
 );
}
