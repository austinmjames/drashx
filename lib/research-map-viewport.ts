export type MapViewport={zoom:number;x:number;y:number};
export const mapViewportDefault:MapViewport={zoom:1,x:0,y:0};
export const mapZoomMax=6;
export function boundMapViewport(width:number,height:number,zoom:number,x:number,y:number):MapViewport{
 const z=Math.max(1,Math.min(mapZoomMax,Number.isFinite(zoom)?zoom:1));
 return {zoom:z,x:Math.max(0,Math.min(width-width/z,Number.isFinite(x)?x:0)),y:Math.max(0,Math.min(height-height/z,Number.isFinite(y)?y:0))};
}
export function zoomMapViewport(v:MapViewport,width:number,height:number,factor:number,anchorX=.5,anchorY=.5){
 const z=Math.max(1,Math.min(mapZoomMax,v.zoom*factor));
 return boundMapViewport(width,height,z,v.x+anchorX*(width/v.zoom-width/z),v.y+anchorY*(height/v.zoom-height/z));
}
export function panMapViewport(v:MapViewport,width:number,height:number,dx:number,dy:number){
 return boundMapViewport(width,height,v.zoom,v.x+dx*width/v.zoom,v.y+dy*height/v.zoom);
}
