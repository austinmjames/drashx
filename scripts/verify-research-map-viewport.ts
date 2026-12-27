import assert from "node:assert/strict";
import {fitMapViewport,inMapViewport,reframeMapViewport,viewHeight,worldZoomMax,mapViewportDefault,zoomMapViewport,panMapViewport,boundMapViewport,mapZoomMax,spreadViewport} from "../lib/research-map-viewport";
const v=zoomMapViewport(mapViewportDefault,1000,600,2);
assert.deepEqual(v,{zoom:2,x:250,y:150});
assert.deepEqual(zoomMapViewport(v,1000,600,.5),mapViewportDefault);
assert.deepEqual(zoomMapViewport(mapViewportDefault,1000,600,2,0,0),{zoom:2,x:0,y:0});
assert.equal(zoomMapViewport(v,1000,600,100).zoom,mapZoomMax);
assert.deepEqual(panMapViewport(v,1000,600,100,-100),{zoom:2,x:500,y:0});
assert.deepEqual(boundMapViewport(1000,600,0,20,20),mapViewportDefault);
const pile:[number,number][]=[[500,300],[504,302],[900,100]];
assert.deepEqual(spreadViewport(mapViewportDefault,[500,300],pile,20,1000,600),pile.slice(0,2),"covered pins spread out");
assert.equal(spreadViewport(mapViewportDefault,[900,100],pile,20,1000,600),null,"a lone pin opens");
assert.equal(spreadViewport({zoom:119,x:0,y:0},[500,300],pile,20,1000,600),null,"no closer view to give");
assert.equal(spreadViewport(mapViewportDefault,[500,300],[[500,300],[500,300]],20,1000,600),null,"the same spot cannot spread");
// A box of another shape (#724): a tall one centers the whole map, a wide one fills its width, and points stay in view.
for(const frame of [250,600,1000]){
 const home=reframeMapViewport(mapViewportDefault,1000,600,frame),middle=home.y+viewHeight(home,600)/2;
 assert.equal(home.zoom,1);assert(Math.abs(middle-300)<1e-9);assert.equal(home.y,300-frame/2);
 const points=[[200,200],[300,300]] as [number,number][],fitted=fitMapViewport(points,1000,600,worldZoomMax,.18,frame);
 assert(fitted.frame===frame&&points.every(p=>inMapViewport(fitted,1000,600,p)));
 const other=reframeMapViewport(fitted,1000,600,frame*1.5);assert(points.every(p=>inMapViewport(other,1000,600,p)),"a new shape keeps the points");
 // The spot under the pointer stays there while zooming, and moving stops at the edge.
 const near=zoomMapViewport(home,1000,600,4,.25,.5,worldZoomMax),spot=near.y+.5*viewHeight(near,600);assert(Math.abs(spot-300)<1e-9&&Math.abs(near.x+.25*1000/near.zoom-250)<1e-9);
 const low=panMapViewport(near,1000,600,0,99,worldZoomMax);assert(Math.abs(low.y+viewHeight(low,600)-600)<1e-9);
 assert.deepEqual(fitMapViewport([],1000,600,worldZoomMax,.18,frame),home);
}
console.log("Resource map bounded zoom, anchored zoom, pan, reset and finite viewport PASS");
