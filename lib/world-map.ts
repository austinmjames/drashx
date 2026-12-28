// One world frame for research, project and printed maps (#492, #493, #494). Every map is linear in
// longitude and latitude, so the sharper regional outlines sit on the world by scaling alone.
import {viewHeight,type MapViewport} from "./research-map-viewport";
import type {MapRegion} from "./research-maps";

/** scale x, scale y, move x, move y */
export type LayerPlacement=readonly [number,number,number,number];
export type GeographyLayer={region:MapRegion;place:LayerPlacement;box:{x:number;y:number;width:number;height:number}};

export function mapCoordinates(region:MapRegion,[x,y]:readonly [number,number]){
 const [west,south,east,north]=region.bounds,round=(n:number)=>Math.round(n*1e5)/1e5;
 return {longitude:round(Math.max(west,Math.min(east,west+x/region.width*(east-west)))),latitude:round(Math.max(south,Math.min(north,north-y/region.height*(north-south))))};
}
export function regionBox(world:MapRegion,region:MapRegion){
 const [west,south,east,north]=region.bounds,[w,s,e,n]=world.bounds;
 return {x:(west-w)/(e-w)*world.width,y:(n-north)/(n-s)*world.height,width:(east-west)/(e-w)*world.width,height:(north-south)/(n-s)*world.height};
}
/** Outlines to draw for a view, coarse first. Detail starts at zoom 3. A view inside one region needs only that region. */
export function geographyLayers(world:MapRegion,regions:readonly MapRegion[],view:MapViewport):GeographyLayer[]{
 const base:GeographyLayer={region:world,place:[1,1,0,0],box:{x:0,y:0,width:world.width,height:world.height}};
 if(view.zoom<3)return [base];
 const right=view.x+world.width/view.zoom,bottom=view.y+viewHeight(view,world.height);
 const detail=regions.map(region=>{const box=regionBox(world,region);return {region,place:[box.width/region.width,box.height/region.height,box.x,box.y] as LayerPlacement,box};})
  .sort((a,b)=>b.box.width-a.box.width);
 const inside=detail.filter(({box})=>box.x<=view.x&&box.y<=view.y&&box.x+box.width>=right&&box.y+box.height>=bottom).at(-1);
 if(inside)return [inside];
 return [base,...detail.filter(({box})=>box.x<right&&box.y<bottom&&box.x+box.width>view.x&&box.y+box.height>view.y)];
}

export type LabelBox={x:number;y:number;width:number;height:number};
export type PlacedLabel=LabelBox&{text:string};
const overlaps=(a:LabelBox,b:LabelBox)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
/** Generous estimate, so real text never exceeds its box. */
const textWidth=(text:string,size:number)=>[...text].reduce((sum,char)=>sum+(/\p{M}/u.test(char)?0:/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/u.test(char)?1.05:/[A-ZMW@%]/u.test(char)?.75:.6),0)*size;
/**
 * Finds a clear spot beside each marker, in screen pixels. A label that would be cut off, or would cover
 * a marker or another label, is null: that point keeps its number and stays in the legend.
 */
export function placeMapLabels(points:readonly {text:string;at:readonly [number,number]|null}[],width:number,height:number,size=12,marker=11):(PlacedLabel|null)[]{
 const gap=4,markers=points.flatMap(({at})=>at?[{x:at[0]-marker,y:at[1]-marker,width:marker*2,height:marker*2}]:[]),placed:PlacedLabel[]=[];
 return points.map(({text,at})=>{
  if(!at||!text.trim())return null;
  const box={width:textWidth(text,size)+4,height:size*1.4},[x,y]=at,near=marker+gap;
  const spots=[[x+near,y-box.height/2],[x-near-box.width,y-box.height/2],[x-box.width/2,y-near-box.height],[x-box.width/2,y+near],
   [x+near*.8,y-near*.8-box.height],[x+near*.8,y+near*.8],[x-near*.8-box.width,y-near*.8-box.height],[x-near*.8-box.width,y+near*.8]];
  for(const [left,top] of spots){
   const label={text,x:left,y:top,...box};
   if(left<2||top<2||left+box.width>width-2||top+box.height>height-2||[...markers,...placed].some(other=>overlaps(label,other)))continue;
   placed.push(label);
   return label;
  }
  return null;
 });
}

/**
 * Moves numbered markers apart when they would cover each other, in screen pixels. A marker with room stays on its
 * point; a crowded one goes to the nearest clear spot, leaning away from its neighbors. Null points are skipped.
 * If the map has no clear spot left the marker is null, never stacked: the caller shows a plain dot and the legend names it.
 */
export function spreadMapNumbers(points:readonly (readonly [number,number]|null)[],blocked:readonly {x:number;y:number;width:number;height:number}[],width:number,height:number,radius:number):([number,number]|null)[]{
 const apart=radius*2+3,dot=5,near=(a:readonly [number,number],b:readonly [number,number],limit:number)=>Math.hypot(a[0]-b[0],a[1]-b[1])<limit;
 const inside=(x:number,y:number)=>x>=radius+1&&y>=radius+1&&x<=width-radius-1&&y<=height-radius-1;
 const covers=(x:number,y:number)=>blocked.some(box=>overlaps({x:x-radius,y:y-radius,width:radius*2,height:radius*2},box));
 const out=points.map((at,i)=>at&&!points.some((other,j)=>other&&j!==i&&near(at,other,apart))&&inside(at[0],at[1])&&!covers(at[0],at[1])?[...at] as [number,number]:null);
 points.forEach((at,i)=>{
  if(!at||out[i])return;
  const crowd=points.filter((other):other is [number,number]=>!!other&&near(at,other,apart*3)),middle=[0,1].map(axis=>crowd.reduce((sum,point)=>sum+point[axis],0)/crowd.length);
  const away=Math.hypot(at[0]-middle[0],at[1]-middle[1])<.5?i*2.4:Math.atan2(at[1]-middle[1],at[0]-middle[0]);
  // The whole map is searched, first keeping other places uncovered, then only the other numbers and names.
  for(const uncovered of [true,false])for(let distance=apart;distance<=width+height&&!out[i];distance+=radius/2)for(let step=0;step<24;step++){
   const angle=away+(step%2?1:-1)*Math.ceil(step/2)*Math.PI/12,x=at[0]+Math.cos(angle)*distance,y=at[1]+Math.sin(angle)*distance;
   if(!inside(x,y)||covers(x,y)||out.some(other=>other&&near([x,y],other,apart))||uncovered&&points.some(other=>other&&near([x,y],other,radius+dot)))continue;
   out[i]=[x,y];break;
  }
 });
 // Trading places whenever that shortens the two lines also uncrosses them. Each trade is shorter, so this ends.
 const reach=(i:number,j:number)=>Math.hypot(points[i]![0]-out[j]![0],points[i]![1]-out[j]![1]);
 const moved=points.flatMap((at,i)=>at&&out[i]&&(out[i]![0]!==at[0]||out[i]![1]!==at[1])?[i]:[]);
 for(let trading=true;trading;){
  trading=false;
  for(const i of moved)for(const j of moved)if(i<j&&reach(i,j)+reach(j,i)<reach(i,i)+reach(j,j)-.01){[out[i],out[j]]=[out[j],out[i]];trading=true;}
 }
 return out;
}
