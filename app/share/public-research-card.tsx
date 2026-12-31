import {ImageResponse} from "next/og";
import mapLand from "@/data/research/map-land.json";
import {DX_PATH} from "@/app/components/dx-monogram";
import type {ResearchSnapshot} from "@/lib/public-research";
import {researchHighlights,researchSummary} from "@/lib/public-research-share";
import {mapPosition,type MapRegion} from "@/lib/research-maps";
import {shareCardFonts,shareCardFontFamily} from "@/lib/share-card-fonts";
import {cardColors,publicWorkCardHeaders,textBlock} from "./public-work-card";

const {ink,muted,canvas,line}=cardColors,land="#dfe3e8",mapWidth=420,mapHeight=400;

/** The smallest map that shows the most places, cropped around them. Null when none of the places is on a map. */
function mapView(snapshot:Extract<ResearchSnapshot,{kind:"map"}>){
 const views=(mapLand.regions as MapRegion[]).map(region=>({region,positions:snapshot.points.map(point=>mapPosition(region,point))}));
 const shown=(view:typeof views[number])=>view.positions.filter(Boolean).length;
 const best=views.reduce((a,b)=>shown(b)>shown(a)?b:a),spots=best.positions.filter(position=>position!==null);
 if(!spots.length)return null;
 const xs=spots.map(spot=>spot[0]),ys=spots.map(spot=>spot[1]),mid=(values:number[])=>(Math.min(...values)+Math.max(...values))/2;
 const span=(values:number[])=>Math.max(...values)-Math.min(...values),ratio=mapWidth/mapHeight;
 const height=Math.max(span(ys)*1.35,span(xs)*1.35/ratio,150),width=height*ratio;
 return {...best,scale:height/mapHeight,box:[mid(xs)-width/2,mid(ys)-height/2,width,height]};
}

export function publicResearchPreviewImage(snapshot:ResearchSnapshot){
 const map=snapshot.kind==="map"?mapView(snapshot):null,column=map?590:1048,rows=researchHighlights(snapshot,3);
 return new ImageResponse(
  <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",padding:"52px 76px",background:canvas,color:ink,fontFamily:shareCardFontFamily,justifyContent:"space-between"}}>
   <div style={{display:"flex",flex:1,justifyContent:"space-between"}}>
    <div style={{display:"flex",flexDirection:"column",width:column,justifyContent:"space-between",paddingBottom:24}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%"}}>
      <svg viewBox="0 0 1024 700" width={108} height={74} fill={ink}><path d={DX_PATH}/></svg>
      <div style={{display:"flex",border:`2px solid ${line}`,borderRadius:28,padding:"10px 22px",fontSize:30,color:muted}}>{snapshot.kind==="map"?"Map":"Timeline"}</div>
     </div>
     <div style={{display:"flex",flexDirection:"column",gap:16,width:"100%"}}>
      {textBlock(snapshot.title,map?60:72,map?22:36,map?3:2,52,ink,700,column-48)}
      <div style={{display:"flex",fontSize:30,color:muted}}>{researchSummary(snapshot)}</div>
      {!map&&<div style={{display:"flex",flexDirection:"column",gap:10,width:"100%"}}>{rows.map((row,i)=><div key={i} style={{display:"flex",width:"100%"}}>{textBlock(row.date?`${row.date} · ${row.label}`:row.label,60,62,1,29,ink,400,column-48)}</div>)}</div>}
     </div>
    </div>
    {map&&<div style={{display:"flex",width:mapWidth,height:mapHeight,borderRadius:28,overflow:"hidden",border:`2px solid ${line}`,background:"#ffffff"}}>
     <svg width={mapWidth} height={mapHeight} viewBox={map.box.join(" ")}>
      {map.region.paths.map((d,i)=><path key={i} d={d} fill={land} stroke={muted} strokeWidth={map.scale}/>)}
      {snapshot.kind==="map"&&snapshot.routes.flatMap((route,i)=>route.waypoints.slice(1).map((to,j)=>{const a=map.positions[route.waypoints[j]],b=map.positions[to];return a&&b?<line key={`${i}-${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={ink} strokeWidth={3*map.scale} strokeDasharray={route.style==="solid"?undefined:route.style==="dash"?`${12*map.scale} ${8*map.scale}`:`${3*map.scale} ${7*map.scale}`}/>:null;}))}
      {map.positions.map((spot,i)=>spot?<circle key={i} cx={spot[0]} cy={spot[1]} r={9*map.scale} fill={ink} stroke="#ffffff" strokeWidth={3*map.scale}/>:null)}
     </svg>
    </div>}
   </div>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderTop:`2px solid ${line}`,paddingTop:22,fontSize:29,color:muted}}><div style={{display:"flex"}}>{`See the full ${snapshot.kind} on DrashX`}</div><div style={{display:"flex",color:ink}}>drashx.com</div></div>
  </div>,{width:1200,height:630,fonts:shareCardFonts(),headers:publicWorkCardHeaders});
}
