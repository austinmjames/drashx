import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import land from "../data/research/map-land.json";
import geography from "../data/research/map-world.json";
import {emptyMap,newPinLabel,removePoint,withMapDisplay,type Point} from "../lib/project-maps";
import {printMapSources,printProjectMap,researchPrintLayout,type PrintMapPoint} from "../lib/project-research-print";
import {fitMapViewport,inMapViewport,mapViewportDefault,panMapViewport,worldZoomMax,zoomMapViewport} from "../lib/research-map-viewport";
import {mapPosition,naturalEarthSource,type MapRegion} from "../lib/research-maps";
import {geographyLayers,mapCoordinates,placeMapLabels,spreadMapNumbers} from "../lib/world-map";

// #492: pinned public-domain world outline, kept out of the published catalog hash.
const world=geography.world as MapRegion,regions=land.regions as MapRegion[],{width,height}=world;
assert.equal(createHash("sha256").update(readFileSync("data/research/map-world.json")).digest("hex"),"f7b028ad33694502b2639c149f0e08ac71aba2ffb2d687a2942a3c2440f765b7");
assert.equal(geography.revision,naturalEarthSource.version);
assert(!readFileSync("lib/public-research.ts","utf8").includes("map-world"),"published snapshots keep their catalog version");
for(const d of [...world.paths,...world.lakes])assert(/^[MLZ0-9,.-]+$/u.test(d));

// Every valid coordinate has a place, and a dropped pin returns the coordinate it was dropped on.
for(const [latitude,longitude] of [[31.7767,35.2342],[-90,-180],[90,180],[0,0],[-33.9,151.2]]){
 const back=mapCoordinates(world,mapPosition(world,{latitude,longitude})!);
 assert(Math.abs(back.latitude-latitude)<1e-4&&Math.abs(back.longitude-longitude)<1e-4);
}
assert.deepEqual(mapCoordinates(world,[-50,9999]),{longitude:-180,latitude:-90});

// Fit all: every point in frame, across regions, for one point and for none.
const at=(latitude:number,longitude:number)=>mapPosition(world,{latitude,longitude})!;
const jerusalem=at(31.7767,35.2342),rome=at(41.9,12.5),lima=at(-12,-77),sydney=at(-33.9,151.2);
for(const set of [[jerusalem],[jerusalem,rome],[lima,sydney],[at(89,0),at(-89,0)]]){
 const view=fitMapViewport(set,width,height);
 assert(set.every(xy=>inMapViewport(view,width,height,xy))&&view.zoom>=1&&view.zoom<=worldZoomMax);
}
assert.deepEqual(fitMapViewport([],width,height),mapViewportDefault);
assert(fitMapViewport([jerusalem],width,height).zoom>20&&fitMapViewport([lima,sydney],width,height).zoom<1.7);
const near=fitMapViewport([jerusalem],width,height);
assert.equal(zoomMapViewport(near,width,height,1e9,.5,.5,worldZoomMax).zoom,worldZoomMax);
assert.equal(panMapViewport(near,width,height,1e9,0,worldZoomMax).x,width-width/near.zoom);

// Detail: coarse outline for the world, one sharp region when the view sits inside it.
assert.deepEqual(geographyLayers(world,regions,mapViewportDefault).map(l=>l.region.id),["world"]);
assert.deepEqual(geographyLayers(world,regions,fitMapViewport([jerusalem],width,height,120)).map(l=>l.region.id).at(-1),"near-east");
assert.deepEqual(geographyLayers(world,regions,fitMapViewport([lima],width,height)).map(l=>l.region.id),["world"]);
const [levant]=geographyLayers(world,[regions[0]],zoomMapViewport(near,width,height,3,.5,.5,worldZoomMax));
assert.equal(levant.region.id,"levant");
const local=mapPosition(regions[0],{latitude:31.7767,longitude:35.2342})!;
assert(Math.hypot(local[0]*levant.place[0]+levant.place[2]-jerusalem[0],local[1]*levant.place[1]+levant.place[3]-jerusalem[1])<.01,"regional and world positions agree");

// #494: names never leave the frame, cover a marker or cover each other.
const crowd=Array.from({length:40},(_,i)=>({text:i%3?`Place number ${i}`:"בֵּית לֶחֶם",at:[8+(i*37)%380,8+(i*53)%280] as [number,number]}));
const spots=placeMapLabels(crowd,390,290),named=spots.flatMap(s=>s?[s]:[]);
assert(named.length>3&&named.length<40,"crowded names fall back to numbers");
named.forEach((a,i)=>{
 assert(a.x>=0&&a.y>=0&&a.x+a.width<=390&&a.y+a.height<=290);
 for(const b of named.slice(i+1))assert(!(a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height));
 for(const {at:[x,y]} of crowd)assert(!(x+11>a.x&&x-11<a.x+a.width&&y+11>a.y&&y-11<a.y+a.height));
});
assert.deepEqual(placeMapLabels([{text:"x".repeat(120),at:[100,100]},{text:"Hidden",at:null},{text:" ",at:[50,50]}],390,290),[null,null,null]);

// Printed numbers never cover each other, a name, or another place, and a number with room stays put (#494).
const tight:[number,number][]=[[400,300],[401,303],[404,299],[398,306],[420,300],[3,3],[700,100],[400,300]];
const taken={x:425,y:280,width:90,height:21},seats=spreadMapNumbers([...tight,null],[taken],800,477,13);
assert.deepEqual(seats[6],[700,100]);assert.equal(seats[8],null);
seats.forEach((seat,i)=>{
 if(!seat)return;
 assert(seat[0]>=13&&seat[1]>=13&&seat[0]<=787&&seat[1]<=464,"number stays on the map");
 assert(!(seat[0]+13>taken.x&&seat[0]-13<taken.x+taken.width&&seat[1]+13>taken.y&&seat[1]-13<taken.y+taken.height),"number avoids names");
 seats.slice(i+1).forEach(other=>assert(!other||Math.hypot(seat[0]-other[0],seat[1]-other[1])>=28,"numbers do not overlap"));
});
const many=spreadMapNumbers(Array.from({length:40},(_,i)=>[400+i%7,240+i%5] as [number,number]),[],800,477,13).map(seat=>seat!);
many.forEach((seat,i)=>many.slice(i+1).forEach(other=>assert(Math.hypot(seat[0]-other[0],seat[1]-other[1])>=28)));

// 78 places in the map's corner beside two names, and 60 in one spot among 20 names.
const corner=[{x:25,y:25,width:200,height:21},{x:25,y:55,width:200,height:21},{x:1,y:1,width:12,height:12},{x:1,y:31,width:12,height:12}];
const cornered=[...Array.from({length:78},(_,i)=>[3+i%7,3+i%5] as [number,number]),null,null];
const spreadOut=Array.from({length:20},(_,i)=>[60+i*37%700,40+i*83%400] as [number,number]),besides=placeMapLabels(spreadOut.map((at,i)=>({text:`A long name for place ${i}`,at})),800,477,15,10);
const mixed=[...Array.from({length:60},(_,i)=>[400+i%7,240+i%5] as [number,number]),...spreadOut.map((at,i)=>besides[i]?null:at)];
for(const [spots,boxes] of [[cornered,corner],[mixed,[...besides.filter(name=>!!name),...spreadOut.map(([x,y])=>({x:x-6,y:y-6,width:12,height:12}))]]] as const){
 const seated=spreadMapNumbers(spots,boxes,800,477,13);
 seated.forEach((a,i)=>{
  assert.equal(!!a,!!spots[i],"every number finds a seat");if(!a)return;
  assert(a[0]>=13&&a[1]>=13&&a[0]<=787&&a[1]<=464&&!boxes.some(b=>a[0]+13>b.x&&a[0]-13<b.x+b.width&&a[1]+13>b.y&&a[1]-13<b.y+b.height));
  seated.slice(i+1).forEach(b=>assert(!b||Math.hypot(a[0]-b[0],a[1]-b[1])>=28));
 });
}
// With no clear space at all a number is left to the legend instead of being stacked.
assert.deepEqual(spreadMapNumbers([[100,100],[101,100]],[{x:0,y:0,width:800,height:477}],800,477,13),[null,null]);

// Four neighbors around Jerusalem: no two lines back to their places cross.
const hills:[number,number][]=[[600,300],[598,303],[606,297],[596,309]],moved=spreadMapNumbers(hills,[],800,477,13).map(seat=>seat!);
const side=(a:number[],b:number[],c:number[])=>Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
hills.forEach((a,i)=>hills.slice(i+1).forEach((c,k)=>{const b=moved[i],d=moved[i+1+k];assert(!(side(a,b,c)!==side(a,b,d)&&side(c,d,a)!==side(c,d,b)),"lines do not cross");}));

// Saved maps stay as they were unless the author asks for names.
const pins=["Pin 2","Rome"].map((label,i)=>({id:String(i),kind:"custom",label,latitude:1,longitude:1,certainty:"approximate",source:"",note:"",icon:"pin"}) as Point);
const labelled=withMapDisplay({points:pins,routes:[]},true);
assert.equal(labelled.display,"labels");assert(!("display" in withMapDisplay(labelled,false)));assert(!("display" in emptyMap()));
assert.equal(removePoint(labelled,"0").display,"labels");
assert.equal(newPinLabel(pins),"Pin 3");assert.equal(newPinLabel([pins[0]]),"Pin 3");

// Print: one fitted grayscale map, escaped names, a complete legend and no page color.
const print=(id:string,label:string,latitude:number,longitude:number):PrintMapPoint=>({id,label,latitude,longitude,certainty:"approximate",source:"",note:""});
const points=[print("a","Jerusalem <b>",31.7767,35.2342),print("b","Bethlehem",31.7054,35.2024),print("c","Rome",41.9,12.5),print("d","Lima",-12,-77)];
const routes=[{label:"Journey",waypoints:["a","c"],style:"dash" as const,note:""}];
for(const display of [undefined,"labels"] as const){
 const html=printProjectMap({id:"m",title:"Test",points,routes,display},regions,world,researchPrintLayout({trim:3,margins:"standard"})).join("");
 assert.equal(html.split("<svg").length,2);assert(!html.includes("<b>")&&html.includes("Jerusalem &lt;b&gt;"));
 for(const [,color] of html.matchAll(/(?:fill|stroke)="(#[0-9a-f]+)"/gu))assert(/^#(.)\1*$/u.test(color)||/^#(..)\1\1$/u.test(color),`${color} is gray`);
 const map=html.slice(html.indexOf("<svg"),html.indexOf("</svg>"));
 assert.equal(map.includes(">Rome</text>"),display==="labels");assert.equal(map.includes(">3</text>"),display!=="labels");
 const key=html.slice(html.indexOf("</svg>"),html.indexOf("map-routes"));assert.equal(key.includes("Rome</bdi></p>"),display!=="labels","the key names only places the map does not");
 const sources=printMapSources({id:"m",title:"Test",points,routes,display}).join("");assert(!sources.includes("<b>")&&["1. ","2. ","3. ","4. "].every(n=>sources.includes(`<strong>${n}`)),"sources list every point");
}
// The most points a map can hold (80), as printed: every number is whole and clear of the other numbers and names.
const full:Record<string,(i:number)=>[number,number]>={"one place":()=>[31.78,35.23],"tight cluster":i=>[31.7+i%9*.01,35.2+i%7*.01],"far corners":i=>[[84,-179],[84,179],[-84,-179],[-84,179]][i%4].map((v,axis)=>v-Math.sign(v)*(i>>2)*(axis?.2:.1)) as [number,number],"along one edge":i=>[-80+i*2,i?179.9:-179.9],spread:i=>[-60+i*37%130,-170+i*53%340]};
for(const size of ["half","page","sideways"] as const)for(const [name,place] of Object.entries(full))for(const display of [undefined,"labels"] as const){
 const crowd=Array.from({length:80},(_,i)=>print(String(i),i%3?`Place ${i}`:`A long name for place number ${i}`,...place(i)));
 const html=printProjectMap({id:"m",title:"Full",points:crowd,routes:[],display},regions,world,researchPrintLayout({trim:size==="half"?0:3,margins:"standard",researchMapSize:size})).join(""),svg=html.slice(0,html.indexOf("</svg>")),[,w,h]=svg.match(/<rect width="([\d.]+)" height="([\d.]+)"/u)!.map(Number),k=Number(svg.match(/fill="none" stroke="#999" stroke-width="([\d.]+)"/u)![1]),r=13*k;
 const numbers=[...svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="[\d.]+" fill="white"/gu)].map(m=>[Number(m[1]),Number(m[2])]);
 const names=[...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" font-size="[\d.]+" font-weight="600"/gu)].map(m=>[Number(m[1]),Number(m[2])-5*k]);
 assert.equal(numbers.length+names.length,80,`${name}: every place is marked`);if(!display)assert.equal(numbers.length,80);
 numbers.forEach(([x,y],i)=>{
  assert(x>=r&&y>=r&&x<=w-r&&y<=h-r,`${name}: number is not cut off`);
  numbers.slice(i+1).forEach(b=>assert(Math.hypot(x-b[0],y-b[1])>=r*2+1.9,`${name}: numbers do not overlap`));
  names.forEach(b=>assert(Math.hypot(x-b[0],y-b[1])>=20*k-.5,`${name}: number is clear of names`));
 });
}
console.log("World map frame, fit, detail layers, pin coordinates, collision-free names and grayscale print PASS");
