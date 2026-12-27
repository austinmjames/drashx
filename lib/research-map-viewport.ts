/** `frame` is the height shown at zoom 1, in map units, when the map fills a box of another shape. Without it the box has the shape of the map. */
export type MapViewport={zoom:number;x:number;y:number;frame?:number};
/** The height a view shows, in map units. */
export const viewHeight=(v:MapViewport,height:number)=>(v.frame??height)/v.zoom;
export const mapViewportDefault:MapViewport={zoom:1,x:0,y:0};
export const mapZoomMax=6;
/** The world view needs far more range: at 120 the frame spans three degrees. */
export const worldZoomMax=120;
export function boundMapViewport(width:number,height:number,zoom:number,x:number,y:number,max=mapZoomMax,frame?:number):MapViewport{
 const z=Math.max(1,Math.min(max,Number.isFinite(zoom)?zoom:1));
 // A box taller than the map keeps the map in its middle.
 const spare=height-(frame??height)/z,top=spare<0?spare/2:Math.max(0,Math.min(spare,Number.isFinite(y)?y:0));
 return {zoom:z,x:Math.max(0,Math.min(width-width/z,Number.isFinite(x)?x:0)),y:top,...(frame===undefined?{}:{frame})};
}
export function zoomMapViewport(v:MapViewport,width:number,height:number,factor:number,anchorX=.5,anchorY=.5,max=mapZoomMax){
 const z=Math.max(1,Math.min(max,v.zoom*factor));
 return boundMapViewport(width,height,z,v.x+anchorX*(width/v.zoom-width/z),v.y+anchorY*(viewHeight(v,height)-(v.frame??height)/z),max,v.frame);
}
export function panMapViewport(v:MapViewport,width:number,height:number,dx:number,dy:number,max=mapZoomMax){
 return boundMapViewport(width,height,v.zoom,v.x+dx*width/v.zoom,v.y+dy*viewHeight(v,height),max,v.frame);
}
/** The same view in a box of another shape: its middle stays, and nothing it showed is cut off unless the whole map was in view. */
export function reframeMapViewport(v:MapViewport,width:number,height:number,frame:number,max=mapZoomMax):MapViewport{
 const zoom=Math.max(1,v.zoom*Math.min(1,frame/(v.frame??height)));
 return boundMapViewport(width,height,zoom,v.x+width/v.zoom/2-width/zoom/2,v.y+viewHeight(v,height)/2-frame/zoom/2,max,frame);
}
/** Smallest frame holding every point, with room around it. No points keeps the whole map. */
export function fitMapViewport(points:readonly (readonly [number,number])[],width:number,height:number,max=worldZoomMax,padding=.18,frame?:number,least=width/45):MapViewport{
 const valid=points.filter(p=>p.every(Number.isFinite));
 if(!valid.length)return frame===undefined?mapViewportDefault:reframeMapViewport(mapViewportDefault,width,height,frame,max);
 const xs=valid.map(p=>p[0]),ys=valid.map(p=>p[1]);
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 // A lone point still shows about eight degrees around it, enough to recognize the coast.
 const span=Math.max((right-left)/(1-2*padding),(bottom-top)/(1-2*padding)*width/(frame??height),least);
 const zoom=Math.max(1,Math.min(max,width/span));
 return boundMapViewport(width,height,zoom,(left+right)/2-width/zoom/2,(top+bottom)/2-(frame??height)/zoom/2,max,frame);
}
export function inMapViewport(v:MapViewport,width:number,height:number,[x,y]:readonly [number,number]){
 return x>=v.x&&x<=v.x+width/v.zoom&&y>=v.y&&y<=v.y+viewHeight(v,height);
}
/** The points covering `point`, when closing in on them would pull them apart; otherwise null. */
export function spreadViewport(v:MapViewport,point:readonly [number,number],points:readonly (readonly [number,number])[],reach:number,width:number,height:number){
 const pile=points.filter(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<reach);
 if(!pile.some(p=>p[0]!==point[0]||p[1]!==point[1]))return null;
 return fitMapViewport(pile,width,height,worldZoomMax,.18,v.frame).zoom>v.zoom*1.2?pile:null;
}
