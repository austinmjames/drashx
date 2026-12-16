import { ImageResponse } from "next/og";

export const alt = "What’s new in DrashX";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ChangelogImage() {
  return new ImageResponse(
    <div style={{display:"flex",height:"100%",width:"100%",flexDirection:"column",justifyContent:"center",padding:"90px",color:"#e8efff",background:"#17243c"}}>
      <div style={{display:"flex",fontSize:30,color:"#b8ccfa",letterSpacing:6}}>DRASHX · RELEASE NOTES</div>
      <div style={{display:"flex",fontSize:84,fontWeight:700,marginTop:28,letterSpacing:-3}}>What’s new in DrashX</div>
      <div style={{display:"flex",fontSize:36,marginTop:22,color:"#b8ccfa"}}>Scripture reader, writing projects, and commentary</div>
    </div>,
    size,
  );
}
