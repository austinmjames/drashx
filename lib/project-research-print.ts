// Print only prevalidated, project-scoped snapshots. User-authored text is
// escaped; geometry is computed from finite coordinates, never raw SVG/HTML.
import {mapPosition,naturalEarthSource,type MapRegion} from "./research-maps";
import {fitMapViewport} from "./research-map-viewport";
import type {ResearchMapSize,ResearchTimelineDetail} from "./research-print-choices";
import {hardcoverPreset,type HardcoverMarginPreset} from "./print";
import {geographyLayers,placeMapLabels,spreadMapNumbers,type LayerPlacement} from "./world-map";
export type PrintMapPoint={id:string;label:string;latitude:number;longitude:number;certainty:string;source:string;note:string};
export type PrintTravelRoute={label:string;waypoints:string[];style:"solid"|"dash"|"dot";note:string};
export type PrintProjectMap={id:string;title:string;points:PrintMapPoint[];routes:PrintTravelRoute[];display?:"labels"};
export type PrintTimelineEvent={title:string;modern:string;hebrew:string;group:string;opinion:string;periodLabel?:string;description?:string;source:string;note:string};
export type PrintProjectTimeline={id:string;title:string;events:PrintTimelineEvent[]};
/** The page a map or timeline is drawn for, in inches inside the margins. */
export type ResearchPrintLayout={mapSize:ResearchMapSize;detail:ResearchTimelineDetail;widthIn:number;heightIn:number};
export function researchPrintLayout(o:{trim:number;margins:HardcoverMarginPreset;researchMapSize?:ResearchMapSize;researchTimelineDetail?:ResearchTimelineDetail}):ResearchPrintLayout{
 const page=hardcoverPreset(o.trim,o.margins,1);
 return {mapSize:o.researchMapSize??"half",detail:o.researchTimelineDetail??"titles",widthIn:page.widthIn-page.outsideIn-page.gutterIn,heightIn:page.heightIn-page.topIn-page.bottomIn};
}
/** Styles for map keys and the drawn timeline, shared by the PDF and EPUB. */
export const researchPrintCss=`.map-key{display:grid;grid-template-columns:repeat(var(--key-columns,3),minmax(0,1fr));column-gap:10pt;font-size:9pt;line-height:12.5pt}
.map-key p,.map-routes p,.research-source p{margin:0}
.map-routes{font-size:9pt;line-height:12.5pt;padding-top:3pt}
.research-source{font-size:8.5pt;line-height:11.5pt;padding-bottom:3pt}
.timeline-event{display:grid;grid-template-columns:80pt minmax(0,1fr);column-gap:16pt}
.timeline-date{font-size:9pt;line-height:13pt;text-align:right;padding-bottom:7pt}
.timeline-date small{display:block}.timeline-date i{display:none}
.timeline-body{position:relative;border-left:.75pt solid #000;padding:0 0 11pt 14pt}
.timeline-body:before{content:"";position:absolute;left:-3.4pt;top:3.5pt;width:6pt;height:6pt;border-radius:50%;background:#000}
.timeline-body p{margin:0;line-height:13.5pt}.timeline-body small{font-size:8.5pt}`;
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
/** Room for the title, folio and running header on the page a map opens. */
function mapHeightIn(title:string,{mapSize,widthIn,heightIn}:ResearchPrintLayout,keyIn:number){
 if(mapSize==="half")return heightIn*.45;
 const titleLines=Math.max(1,Math.ceil(Array.from(title).length*11.5/(widthIn*72)));
 return heightIn-(48+titleLines*26)/72-keyIn;
}
/** One map in the shape of its place on the page, fitted to every point, with names beside the markers or numbers for the key (#494). Grayscale only. */
function fittedMap(map:PrintProjectMap,points:PrintMapPoint[],world:MapRegion,regions:MapRegion[],layout:ResearchPrintLayout,keyIn=0){
 const boxIn=mapHeightIn(map.title,layout,keyIn),sideways=layout.mapSize==="sideways",[longIn,shortIn]=sideways?[boxIn,layout.widthIn]:[layout.widthIn,boxIn];
 const {width}=world,height=width*shortIn/longIn;
 // Names stay 7.5pt and numbers in proportion, whatever the map's size on paper.
 const k=width*7.5/72/longIn/15,radius=13*k;
 const at=points.map(p=>mapPosition(world,p)),placed=at.filter(xy=>!!xy);
 // Several places are shown close up. One alone keeps enough coast around it to be recognized.
 const several=placed.some(xy=>xy[0]!==placed[0][0]||xy[1]!==placed[0][1]);
 const view=fitMapViewport(placed,width,world.height,undefined,.1,height,several?width/120:undefined);
 const spot=at.map(xy=>xy?[(xy[0]-view.x)*view.zoom,(xy[1]-view.y)*view.zoom] as [number,number]:null);
 const labels=map.display==="labels"?placeMapLabels(points.map((p,i)=>({text:p.label,at:spot[i]})),width,height,15*k,10*k):points.map(()=>null);
 const land=geographyLayers(world,regions,view).map(({region,place,box},index)=>{
  const draw=(paths:string[],fill:string,stroke:string)=>paths.filter(d=>pathSafe(d)).map(d=>'<path d="'+framed(d,place,view)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>').join("");
  const cover=index?'<rect x="'+num((box.x-view.x)*view.zoom)+'" y="'+num((box.y-view.y)*view.zoom)+'" width="'+num(box.width*view.zoom)+'" height="'+num(box.height*view.zoom)+'" fill="#e9e9e9"/>':"";
  return cover+draw(region.paths,"#fff","#999")+draw(region.lakes,"#e9e9e9","#aaa")+draw(region.rivers,"none","#bbb");
 }).join("");
 const index=new Map(points.map((p,i)=>[p.id,i]));
 const routes=map.routes.flatMap(route=>route.waypoints.slice(1).map((id,i)=>{
  const a=spot[index.get(route.waypoints[i])??-1],b=spot[index.get(id)??-1];
  return a&&b?'<line x1="'+num(a[0])+'" y1="'+num(a[1])+'" x2="'+num(b[0])+'" y2="'+num(b[1])+'" stroke="#111" stroke-width="'+num(2*k)+'"'+dash(route.style)+'/>':"";
 })).join("");
 // Named points are dots. Numbers keep clear of them, of the names and of each other, with a line back to their place.
 const dots=spot.flatMap((xy,i)=>xy&&labels[i]?[{x:xy[0]-6*k,y:xy[1]-6*k,width:12*k,height:12*k}]:[]);
 const seats=spreadMapNumbers(spot.map((xy,i)=>labels[i]?null:xy),[...dots,...labels.filter(label=>!!label)],width,height,radius);
 const moved=(i:number)=>{const a=spot[i],b=seats[i];return !!a&&!!b&&(a[0]!==b[0]||a[1]!==b[1]);};
 const leads=spot.map((xy,i)=>{const seat=seats[i];return xy&&seat&&moved(i)?'<line x1="'+num(xy[0])+'" y1="'+num(xy[1])+'" x2="'+num(seat[0])+'" y2="'+num(seat[1])+'" stroke="#111" stroke-width="1"/>':"";}).join("");
 const places=spot.map((xy,i)=>xy&&(labels[i]||moved(i)||!seats[i])?'<circle cx="'+num(xy[0])+'" cy="'+num(xy[1])+'" r="'+num((labels[i]?5:3.5)*k)+'" fill="#111" stroke="white" stroke-width="'+(labels[i]?1.5:1)+'"/>':"").join("");
 const markers=leads+places+seats.map((xy,i)=>xy?'<circle cx="'+num(xy[0])+'" cy="'+num(xy[1])+'" r="'+num(radius)+'" fill="white" stroke="#111" stroke-width="2"/><text x="'+num(xy[0])+'" y="'+num(xy[1]+5*k)+'" font-size="'+num(14*k)+'" font-weight="bold" text-anchor="middle" fill="#111">'+(i+1)+'</text>':"").join("");
 const names=labels.map(label=>label?'<text x="'+num(label.x+label.width/2)+'" y="'+num(label.y+label.height/2+5*k)+'" font-size="'+num(15*k)+'" font-weight="600" text-anchor="middle" fill="#111" stroke="white" stroke-width="3" stroke-linejoin="round" paint-order="stroke">'+e(label.text)+'</text>':"").join("");
 const drawing='<rect width="'+num(width)+'" height="'+num(height)+'" fill="#e9e9e9"/>'+land+routes+markers+names+'<rect x="'+num(k)+'" y="'+num(k)+'" width="'+num(width-2*k)+'" height="'+num(height-2*k)+'" fill="none" stroke="#999" stroke-width="'+num(k)+'"/>';
 // Sideways maps read with the book turned clockwise: the map's left edge sits at the foot of the page.
 const [boxWidth,boxHeight]=sideways?[height,width]:[width,height];
 const svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+e(map.title)+'" viewBox="0 0 '+num(boxWidth)+' '+num(boxHeight)+'" data-height-in="'+num(boxIn)+'" font-family="Arimo, Arial, sans-serif" style="width:100%;max-height:'+num(boxIn)+'in;display:block">'+(sideways?'<g transform="translate(0 '+num(width)+') rotate(-90)">'+drawing+'</g>':drawing)+'</svg>';
 return {svg,named:labels.map(label=>!!label)};
}
const lineNames={solid:"solid line",dash:"dashed line",dot:"dotted line"} as const;
/** The map, then only the places whose names are not on it, and its routes. */
export function printProjectMap(map:PrintProjectMap,regions:MapRegion[],world:MapRegion,layout:ResearchPrintLayout):string[]{
 const points=map.points.filter(validCoord);
 if(!points.length)return ['<p>No places have been added.</p>'];
 const columns=layout.widthIn>=4.8?3:2;
 let {svg,named}=fittedMap(map,points,world,regions,layout);
 if(layout.mapSize!=="half"){
  // A short key stays on the map's own page; a long one follows on the next. Resizing can move a name, so look again.
  const routeLines=map.routes.reduce((n,r)=>n+Math.ceil((r.label.length+20+r.note.length+r.waypoints.reduce((m,id)=>m+3+(points.find(p=>p.id===id)?.label.length??0),0))/(layout.widthIn*13)),0);
  let reserved=0;
  for(let pass=0;pass<4;pass++){
   const rows=Math.ceil(named.filter(x=>!x).length/columns),need=rows||routeLines?(12+rows*12.5+routeLines*12.5+map.routes.length*3)/72:0;
   if(need<=reserved)break;
   if(need>layout.heightIn*.25){if(reserved)({svg,named}=fittedMap(map,points,world,regions,layout));break;}
   reserved=need;({svg,named}=fittedMap(map,points,world,regions,layout,reserved));
  }
 }
 const blocks=[svg];
 const key=points.flatMap((point,i)=>named[i]?[]:['<p><strong>'+(i+1)+'</strong> '+span(point.label)+'</p>']);
 for(let i=0;i<key.length;i+=columns)blocks.push('<div class="map-key" style="--key-columns:'+columns+(i?'':';padding-top:7pt')+'">'+key.slice(i,i+columns).join("")+'</div>');
 const label=new Map(points.map(p=>[p.id,p.label]));
 for(const route of map.routes)blocks.push('<div class="map-routes"><p><strong>'+span(route.label)+'</strong> · '+lineNames[route.style]+' · '+route.waypoints.flatMap(id=>label.has(id)?[span(label.get(id)!)]:[]).join(' → ')+(route.note?'<br>'+span(route.note):'')+'</p></div>');
 return blocks;
}
const sourceLine=(html:string)=>'<div class="research-source"><p>'+html+'</p></div>';
/** Coordinates, certainty, notes and sources, printed after the last map or timeline. */
export function printMapSources(map:PrintProjectMap):string[]{
 const points=map.points.filter(validCoord);
 return [...points.map((p,i)=>sourceLine('<strong>'+(i+1)+'. '+span(p.label)+'</strong> · '+num(p.latitude)+'°, '+num(p.longitude)+'° · '+[p.certainty,p.note,p.source].filter(Boolean).map(span).join(' · '))),
  sourceLine((points.length===map.points.length?'':'Some source locations could not be verified; they were omitted rather than guessed. ')+(map.routes.length?'Routes are the author’s interpretation, not confirmed historical paths. ':'')+e(naturalEarthSource.attribution)+', public domain.')];
}
/** Only compact chronological labels belong in the narrow date column.
 * Imported period descriptions are retained with the event, not broken into
 * individual words beside the timeline. A day is a sequence, not a BCE date.
 */
function timelinePrintLabels(event:PrintTimelineEvent){
 const date=/^(?:c\.\s*)?(?:\d{1,5}\s*[–-]\s*\d{1,5}\s+(?:BCE|CE|AM)|\d{1,5}\s+(?:BCE|CE|AM)(?:\s*[–-]\s*\d{1,5}\s+(?:BCE|CE|AM))?)$/u;
 const day=/^Day\s+\d{1,3}(?:\s*[–-]\s*\d{1,3})?$/iu;
 const modern=event.modern.trim(),hebrew=event.hebrew.trim();
 const temporal=date.test(modern)||day.test(modern)||modern==="Before creation";
 const sequence=event.title.match(/^Day\s+\d{1,3}(?=[:\s.–-]|$)/iu)?.[0];
 const hebrewValid=date.test(hebrew)&&hebrew.endsWith(" AM");
 const short=temporal?modern:sequence??(hebrewValid?hebrew:"Undated");
 const context=[event.periodLabel,!temporal&&modern&&modern!=="Undated"?modern:"",!hebrewValid?hebrew:""].filter((v):v is string=>!!v&&v!==short);
 return {modern:short,hebrew:hebrewValid&&short!==hebrew?hebrew:"",context:[...new Set(context)]};
}
/** A line down the page: dates on one side, events on the other. Each event is one block, so the line runs on over any number of pages. */
export function printProjectTimeline(timeline:PrintProjectTimeline,detail:ResearchTimelineDetail):string[]{
 if(!timeline.events.length)return ['<p>No timeline events have been added.</p>'];
 // A label every event shares is said once, at the top.
 const label=(event:PrintTimelineEvent)=>[...new Set([event.group,event.opinion,...timelinePrintLabels(event).context].filter(Boolean))].map(span).join(' · ');
 const first=label(timeline.events[0]),shared=timeline.events.length>1&&!!first&&timeline.events.every(event=>label(event)===first);
 return [...(shared?['<p><small>'+first+'</small></p>']:[]),...timeline.events.map(event=>{
  // Whose account or opinion an event is stays with it, so a disputed date is never printed as settled.
  const meta=shared?'':label(event),dates=timelinePrintLabels(event);
  const more=detail==="full"?[event.description,event.note].filter(x=>!!x).map(x=>'<p>'+span(x!)+'</p>').join(""):"";
  return '<div class="timeline-event"><span class="timeline-date">'+span(dates.modern)+(dates.hebrew?'<small><i> · </i>'+span(dates.hebrew)+'</small>':'')+'</span><div class="timeline-body"><p><strong>'+span(event.title)+'</strong>'+(meta?'<br><small>'+meta+'</small>':'')+'</p>'+more+'</div></div>';
 })];
}
export function printTimelineSources(timeline:PrintProjectTimeline):string[]{
 const cited=timeline.events.filter(event=>event.source);
 return [...cited.map(event=>sourceLine('<strong>'+span(event.title)+'</strong> · '+span(event.source))),
  ...(cited.length<timeline.events.length?[sourceLine((cited.length?'Other dates':'Dates')+' are the author’s own.')]:[])];
}
