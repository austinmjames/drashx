// Print only prevalidated, project-scoped snapshots. User-authored text is
// escaped; geometry is computed from finite coordinates, never raw SVG/HTML.
import {mapPosition,naturalEarthSource,type MapRegion} from "./research-maps";
import {fitMapViewport} from "./research-map-viewport";
import {geographyLayers,placeMapLabels,spreadMapNumbers,type LayerPlacement} from "./world-map";
export type PrintMapPoint={id:string;label:string;latitude:number;longitude:number;certainty:string;source:string;note:string};
export type PrintTravelRoute={label:string;waypoints:string[];style:"solid"|"dash"|"dot";note:string};
export type PrintProjectMap={id:string;title:string;points:PrintMapPoint[];routes:PrintTravelRoute[];display?:"labels"};
export type PrintTimelineEvent={title:string;modern:string;hebrew:string;group:string;opinion:string;source:string;note:string};
export type PrintProjectTimeline={id:string;title:string;events:PrintTimelineEvent[]};
const e=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const span=(s:string)=>'<bdi dir="auto">'+e(s)+'</bdi>';
const num=(n:number)=>Number(n.toFixed(2)).toString();
const validCoord=(p:PrintMapPoint)=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
const pathSafe=(p:string)=>/^[MLZmlz0-9.,\s-]+$/u.test(p);
const dash=(style:PrintTravelRoute["style"])=>style==="dash"?' stroke-dasharray="8 5"':style==="dot"?' stroke-dasharray="2 5"':"";
/** Redraws an outline in frame units. Print and Word renderers ignore non-scaling strokes, so nothing is left to a transform. */
function framed(d:string,[sx,sy,tx,ty]:LayerPlacement,view:{zoom:number;x:number;y:number}){
 return d.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/gu,(_,x:string,y:string)=>num((Number(x)*sx+tx-view.x)*view.zoom)+","+num((Number(y)*sy+ty-view.y)*view.zoom));
}
/** One map fitted to every point, with names beside the markers or numbers for the legend (#494). Grayscale only. */
function fittedMap(map:PrintProjectMap,points:PrintMapPoint[],world:MapRegion,regions:MapRegion[]){
 const {width,height}=world,at=points.map(p=>mapPosition(world,p)),view=fitMapViewport(at.filter(xy=>!!xy),width,height);
 const spot=at.map(xy=>xy?[(xy[0]-view.x)*view.zoom,(xy[1]-view.y)*view.zoom] as [number,number]:null);
 const labels=map.display==="labels"?placeMapLabels(points.map((p,i)=>({text:p.label,at:spot[i]})),width,height,15,10):points.map(()=>null);
 const land=geographyLayers(world,regions,view).map(({region,place,box},index)=>{
  const draw=(paths:string[],fill:string,stroke:string)=>paths.filter(d=>pathSafe(d)).map(d=>'<path d="'+framed(d,place,view)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>').join("");
  const cover=index?'<rect x="'+num((box.x-view.x)*view.zoom)+'" y="'+num((box.y-view.y)*view.zoom)+'" width="'+num(box.width*view.zoom)+'" height="'+num(box.height*view.zoom)+'" fill="#e9e9e9"/>':"";
  return cover+draw(region.paths,"#fff","#999")+draw(region.lakes,"#e9e9e9","#aaa")+draw(region.rivers,"none","#bbb");
 }).join("");
 const index=new Map(points.map((p,i)=>[p.id,i]));
 const routes=map.routes.flatMap(route=>route.waypoints.slice(1).map((id,i)=>{
  const a=spot[index.get(route.waypoints[i])??-1],b=spot[index.get(id)??-1];
  return a&&b?'<line x1="'+num(a[0])+'" y1="'+num(a[1])+'" x2="'+num(b[0])+'" y2="'+num(b[1])+'" stroke="#111" stroke-width="2"'+dash(route.style)+'/>':"";
 })).join("");
 // Named points are dots. Numbers keep clear of them, of the names and of each other, with a line back to their place.
 const dots=spot.flatMap((xy,i)=>xy&&labels[i]?[{x:xy[0]-6,y:xy[1]-6,width:12,height:12}]:[]);
 const seats=spreadMapNumbers(spot.map((xy,i)=>labels[i]?null:xy),[...dots,...labels.filter(label=>!!label)],width,height,13);
 const moved=(i:number)=>{const a=spot[i],b=seats[i];return !!a&&!!b&&(a[0]!==b[0]||a[1]!==b[1]);};
 const leads=spot.map((xy,i)=>{const seat=seats[i];return xy&&seat&&moved(i)?'<line x1="'+num(xy[0])+'" y1="'+num(xy[1])+'" x2="'+num(seat[0])+'" y2="'+num(seat[1])+'" stroke="#111" stroke-width="1"/>':"";}).join("");
 const places=spot.map((xy,i)=>xy&&(labels[i]||moved(i)||!seats[i])?'<circle cx="'+num(xy[0])+'" cy="'+num(xy[1])+'" r="'+(labels[i]?5:3.5)+'" fill="#111" stroke="white" stroke-width="'+(labels[i]?1.5:1)+'"/>':"").join("");
 const markers=leads+places+seats.map((xy,i)=>xy?'<circle cx="'+num(xy[0])+'" cy="'+num(xy[1])+'" r="13" fill="white" stroke="#111" stroke-width="2"/><text x="'+num(xy[0])+'" y="'+num(xy[1]+5)+'" font-size="14" font-weight="bold" text-anchor="middle" fill="#111">'+(i+1)+'</text>':"").join("");
 const names=labels.map(label=>label?'<text x="'+num(label.x+label.width/2)+'" y="'+num(label.y+label.height/2+5)+'" font-size="15" font-weight="600" text-anchor="middle" fill="#111" stroke="white" stroke-width="3" stroke-linejoin="round" paint-order="stroke">'+e(label.text)+'</text>':"").join("");
 const numbered=labels.some(label=>!label);
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+e(map.title)+'" viewBox="0 0 '+num(width)+' '+num(height)+'" font-family="Arimo, Arial, sans-serif" style="width:100%;max-height:5.5in;display:block"><rect width="100%" height="100%" fill="#e9e9e9"/>'+land+routes+markers+names+'</svg>'
  +'<p>'+e(naturalEarthSource.attribution)+' · public-domain geography. '+(numbered?'Numbered markers refer to the legend below; route':'Route')+' lines are author interpretations, not confirmed historical paths.</p>';
}
export function printProjectMap(map:PrintProjectMap,regions:MapRegion[],world?:MapRegion):string[]{
 const pts=map.points.filter(validCoord), numbered=pts.map((point,index)=>({point,index:index+1}));
 // Each regional panel only shows points actually within its verified bounds.
 // If no region covers a custom point, retain a coordinate-only list instead of
 // implying a fabricated geographic location or drawing an unlicensed basemap.
 const panels=world?[world]:regions.filter(region=>pts.some(p=>mapPosition(region,p)));
 const blocks:string[]=world&&pts.length?[fittedMap(map,pts,world,regions)]:[];
 if(!world)for(const region of panels){
  const at=new Map<number,[number,number]>(),ids=new Map<string,[number,number]>();
  for(const {point,index} of numbered){const xy=mapPosition(region,point);if(xy){at.set(index,xy);ids.set(point.id,xy);}}
  const path=(paths:string[],fill:string,stroke:string)=>paths.filter(pathSafe).map(d=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>').join("");
  const travel=map.routes.flatMap(route=>{
   const segments:number[][][]=[];let current:number[][]=[];
   for(const id of route.waypoints){const xy=ids.get(id);if(xy)current.push(xy);else{if(current.length>1)segments.push(current);current=[];}}
   if(current.length>1)segments.push(current);
   return segments.map(segment=>'<polyline points="'+segment.map(([x,y])=>num(x)+','+num(y)).join(' ')+'" fill="none" stroke="#303030" stroke-width="4" '+(route.style==="dash"?'stroke-dasharray="12 8"':route.style==="dot"?'stroke-dasharray="3 8"':'')+'/>');
  }).join("");
  const markers=[...at].map(([index,[x,y]])=>'<circle cx="'+num(x)+'" cy="'+num(y)+'" r="13" fill="white" stroke="#111" stroke-width="2"/><text x="'+num(x)+'" y="'+num(y+5)+'" font-size="14" font-weight="bold" text-anchor="middle" fill="#111">'+index+'</text>').join("");
  const graphic='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+e(region.label)+'" viewBox="0 0 '+num(region.width)+' '+num(region.height)+'" style="width:100%;max-height:5.5in;display:block"><rect width="100%" height="100%" fill="#e9e9e9"/>'+path(region.paths,"#fff","#999")+path(region.lakes,"#e9e9e9","#aaa")+path(region.rivers,"none","#bbb")+travel+markers+'</svg>';
  blocks.push('<h2>'+span(region.label)+'</h2>'+graphic+'<p>'+e(naturalEarthSource.attribution)+' · public-domain geography. Numbered markers refer to the legend below; route lines are author interpretations, not confirmed historical paths.</p>');
 }
 blocks.push('<h2>Point legend</h2>');
 if(!pts.length)blocks.push('<p>No georeferenced points have been added.</p>');
 for(const {point,index} of numbered)blocks.push('<p><strong>'+index+'. '+span(point.label)+'</strong> · '+num(point.latitude)+'°, '+num(point.longitude)+'° · '+span(point.certainty)+(point.note?'<br>'+span(point.note):'')+(point.source?'<br><small>Source: '+span(point.source)+'</small>':'')+'</p>');
 if(map.points.length!==pts.length)blocks.push('<p>Some source locations could not be verified; they were omitted rather than guessed.</p>');
 const outside=pts.filter(p=>!panels.some(region=>mapPosition(region,p)));
 if(outside.length)blocks.push('<p>Points outside the available geographic regions are listed by coordinates only.</p>');
 if(map.routes.length){blocks.push('<h2>Author routes</h2>');for(const route of map.routes){const labels=route.waypoints.map(id=>numbered.find(x=>x.point.id===id)).filter(x=>!!x).map(x=>String(x!.index));blocks.push('<p><strong>'+span(route.label)+'</strong> · '+e(route.style)+' · '+e(labels.join(' → '))+(route.note?'<br>'+span(route.note):'')+'</p>');}}
 return blocks;
}
export function printProjectTimeline(timeline:PrintProjectTimeline):string[]{
 if(!timeline.events.length)return ['<p>No timeline events have been added.</p>'];
 return timeline.events.map(event=>'<p><strong>'+span(event.title)+'</strong><br>'+span(event.modern)+' · '+span(event.hebrew)+(event.group?'<br>Group: '+span(event.group):'')+(event.opinion?' · Opinion: '+span(event.opinion):'')+(event.note?'<br>'+span(event.note):'')+(event.source?'<br><small>Source: '+span(event.source)+'</small>':'')+'</p>');
}
