export type MapViewport={zoom:number;x:number;y:number};
export const mapViewportDefault:MapViewport={zoom:1,x:0,y:0};
export const mapZoomMax=6;
/** The world view needs far more range: at 120 the frame spans three degrees. */
export const worldZoomMax=120;
export function boundMapViewport(width:number,height:number,zoom:number,x:number,y:number,max=mapZoomMax):MapViewport{
 const z=Math.max(1,Math.min(max,Number.isFinite(zoom)?zoom:1));
 return {zoom:z,x:Math.max(0,Math.min(width-width/z,Number.isFinite(x)?x:0)),y:Math.max(0,Math.min(height-height/z,Number.isFinite(y)?y:0))};
}
export function zoomMapViewport(v:MapViewport,width:number,height:number,factor:number,anchorX=.5,anchorY=.5,max=mapZoomMax){
 const z=Math.max(1,Math.min(max,v.zoom*factor));
 return boundMapViewport(width,height,z,v.x+anchorX*(width/v.zoom-width/z),v.y+anchorY*(height/v.zoom-height/z),max);
}
export function panMapViewport(v:MapViewport,width:number,height:number,dx:number,dy:number,max=mapZoomMax){
 return boundMapViewport(width,height,v.zoom,v.x+dx*width/v.zoom,v.y+dy*height/v.zoom,max);
}
/** Smallest frame holding every point, with room around it. No points keeps the whole map. */
export function fitMapViewport(points:readonly (readonly [number,number])[],width:number,height:number,max=worldZoomMax,padding=.18):MapViewport{
 const valid=points.filter(p=>p.every(Number.isFinite));
 if(!valid.length)return mapViewportDefault;
 const xs=valid.map(p=>p[0]),ys=valid.map(p=>p[1]);
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 // A lone point still shows about eight degrees around it, enough to recognize the coast.
 const span=Math.max((right-left)/(1-2*padding),(bottom-top)/(1-2*padding)*width/height,width/45);
 const zoom=Math.max(1,Math.min(max,width/span));
 return boundMapViewport(width,height,zoom,(left+right)/2-width/zoom/2,(top+bottom)/2-height/zoom/2,max);
}
export function inMapViewport(v:MapViewport,width:number,height:number,[x,y]:readonly [number,number]){
 return x>=v.x&&x<=v.x+width/v.zoom&&y>=v.y&&y<=v.y+height/v.zoom;
}
/** The points covering `point`, when closing in on them would pull them apart; otherwise null. */
export function spreadViewport(v:MapViewport,point:readonly [number,number],points:readonly (readonly [number,number])[],reach:number,width:number,height:number){
 const pile=points.filter(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<reach);
 if(!pile.some(p=>p[0]!==point[0]||p[1]!==point[1]))return null;
 return fitMapViewport(pile,width,height).zoom>v.zoom*1.2?pile:null;
}
