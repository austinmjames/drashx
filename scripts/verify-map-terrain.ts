import assert from "node:assert/strict";
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import geography from "../data/research/map-world.json";
import {regionalTerrainInView,placeMapNames,scaleBar,terrainBounds,terrainBox,terrainInView,terrainNames,terrainTiles,terrainZoomMax,terrainZoomMin,zoomLimitAt,type TerrainData} from "../lib/map-terrain";
import {fitMapViewport,mapViewportDefault,panMapViewport,worldZoomMax,zoomMapViewport} from "../lib/research-map-viewport";
import {mapPosition,type MapRegion} from "../lib/research-maps";

// #716: measured terrain sits exactly on the atlas, loads only near its region, and never zooms past its detail.
const world=geography.world as MapRegion,folder="public/maps/terrain/v1",data=JSON.parse(readFileSync(folder+"/terrain.json","utf8")) as TerrainData&{source:Record<string,string>};
const at=(latitude:number,longitude:number)=>mapPosition(world,{latitude,longitude})!,view=(xy:[number,number],zoom:number)=>zoomMapViewport(fitMapViewport([xy],world.width,world.height),world.width,world.height,zoom/45,.5,.5,terrainZoomMax);
assert.deepEqual(data.bounds,[...terrainBounds]);
assert.equal(Object.keys(data.source).length,15);for(const sum of Object.values(data.source))assert.match(sum,/^[0-9a-f]{64}$/);

// Every listed picture exists, nothing else ships, pixels are square on the map, and the whole set stays small.
let bytes=0,files=0;
for(const [id,level] of Object.entries(data.levels)){
 assert.deepEqual(readdirSync(`${folder}/${id}`).map(f=>f.replace(/\.webp$/,"")).sort(),[...level.tiles].sort());
 for(const name of level.tiles){const size=statSync(`${folder}/${id}/${name}.webp`).size;assert(size<80_000,`${id}/${name} is small enough for a phone`);bytes+=size;files++;}
 const box=terrainBox(world);assert(Math.abs(box.width/level.width/(box.height/level.height)-1)<.005,"square pixels");
}
assert(bytes<4_000_000&&files>150&&existsSync("scripts/build-map-terrain.py"));

// Nothing loads for the world, elsewhere or from afar.
const jerusalem=at(31.7767,35.2342),rome=at(41.9,12.5);
assert(!terrainInView(world,mapViewportDefault)&&!terrainInView(world,view(rome,45))&&terrainInView(world,view(jerusalem,45))&&!terrainInView(world,view(jerusalem,terrainZoomMin-1)));
for(const [zoom,width] of [[45,390],[184,1000],[1200,1000]]){
 const v=view(jerusalem,zoom),unit=world.width/width/v.zoom,tiles=terrainTiles(world,data,v,unit);
 assert(tiles.length>0&&tiles.length<40,`${tiles.length} pictures at ${zoom}`);
 const keys=tiles.map(t=>t.key);assert.equal(new Set(keys).size,keys.length);
 assert(tiles.some(t=>jerusalem[0]>=t.x&&jerusalem[0]<=t.x+t.width&&jerusalem[1]>=t.y&&jerusalem[1]<=t.y+t.height));
}
assert.equal(terrainTiles(world,data,view(jerusalem,1200),.0007).at(-1)!.key[0],"0","closest view uses the sharpest pictures");

// Closer only where there is detail. Leaving the region never throws the view back out.
assert.equal(zoomLimitAt(world,view(jerusalem,45),jerusalem),terrainZoomMax);
assert.equal(zoomLimitAt(world,view(rome,45),rome),worldZoomMax);
const deep=view(jerusalem,1000),away=panMapViewport(deep,world.width,world.height,40,0,Math.max(worldZoomMax,deep.zoom));
assert.equal(away.zoom,deep.zoom);assert.equal(zoomLimitAt(world,away,rome),deep.zoom);

// Distance bar: about 111 km to a degree of latitude, shorter along a parallel away from the equator.
assert.equal(scaleBar(world,mapViewportDefault,.8,1000),null);
const v=view(jerusalem,184),unit=world.width/1000/v.zoom,bar=scaleBar(world,v,unit,1000)!;
const km=(at(31.7767,36.2342)[0]-jerusalem[0])/unit/bar.pixels*bar.km;assert(Math.abs(km-94.6)<1,`${km}`);assert(bar.pixels<=140&&[1,2,5].includes(Number(String(bar.km)[0])));

// Rivers end where they really do, checked against known mouths and not against the file that made them.
const mouth=(name:string)=>data.rivers.find(r=>r.name===name)!.lines.at(-1)!.at(-1)!;
for(const [name,latitude,longitude] of [["Jordan",31.76,35.56],["Yarkon",32.1,34.77],["Kishon",32.81,35.03],["Litani",33.34,35.25],["Arnon",31.47,35.57]] as const){
 const [x,y]=mouth(name);assert(Math.abs(x-longitude)<.03&&Math.abs(y-latitude)<.03,`${name} ${x},${y}`);
}
// Names stay in the region, keep clear of pins, edges and each other, and never put a modern border or state on the ground.
for(const {name,at:[x,y]} of terrainNames)assert(x>terrainBounds[0]&&x<terrainBounds[2]&&y>terrainBounds[1]&&y<terrainBounds[3],name);
for(const zoom of [20,45,120,300,700]){
 const v=view(jerusalem,zoom),unit=world.width/600/v.zoom,names=placeMapNames(world,v,unit,[jerusalem]);
 for(const n of names){assert(n.x>0&&n.y>0&&n.x<600);const [mx,my]=[(jerusalem[0]-v.x)/unit,(jerusalem[1]-v.y)/unit];assert(Math.hypot(n.x-mx,n.y-my)>14,n.name);}
 if(zoom===45)assert(names.length>=5);if(zoom===120)assert(names.some(n=>n.name==="Dead Sea"));
}
// Marked places are named first, under their markers; each kind can be left out (#724).
{const at=mapPosition(world,{longitude:35.2137,latitude:31.7683})!,v=fitMapViewport([at],world.width,world.height),unit=world.width/900/v.zoom;
 const all=placeMapNames(world,v,unit,[at],[{name:"Jerusalem",xy:at}]);assert.equal(all[0].kind,"place");assert(all.length>1);
 assert.deepEqual(placeMapNames(world,v,unit,[at],[{name:"Jerusalem",xy:at},{name:"Again",xy:at}],[]).map(n=>n.name),["Jerusalem"],"a second name never covers the first");
 assert.deepEqual(placeMapNames(world,v,unit,[at],[],[]),[]);assert(placeMapNames(world,v,unit,[at],[],["water"]).every(n=>n.kind==="water"));}
console.log(`Map terrain checks passed: ${files} pictures, ${Math.round(bytes/1024)} KB.`);

// AUS-280: data-driven physical names and independently lazy regional relief.
const regionalFolder="public/maps/terrain/regional-v1";
const regional=JSON.parse(readFileSync(regionalFolder+"/terrain.json","utf8")) as TerrainData;
const physical=JSON.parse(readFileSync("data/research/map-physical-names.json","utf8"));
assert.deepEqual(regional.bounds,[-15,5,90,60]);
assert.equal(Object.keys(physical.sourceHashes).length,5);
assert(physical.entries.length>500);
let regionalBytes=0;
for(const [id,level] of Object.entries(regional.levels)){
 assert.deepEqual(readdirSync(`${regionalFolder}/${id}`).map(f=>f.replace(/\.webp$/,"")).sort(),[...level.tiles].sort());
 for(const name of level.tiles){const bytes=statSync(`${regionalFolder}/${id}/${name}.webp`).size;assert(bytes<80_000);regionalBytes+=bytes;}
}
assert(regionalBytes<1_500_000);
const mobile=(lat:number,lon:number,z:number,width=390,height=312)=>{
 const xy=at(lat,lon),unit=world.width/z/width,frame=height*unit*z;
 return {v:{zoom:z,x:xy[0]-world.width/z/2,y:xy[1]-frame/z/2,frame},unit};
};
for(const [lat,lon,z,expectedWater,expectedRange] of [
 [35,24,8,"Mediterranean Sea","Apennines"],
 [40,13,32,"Tyrrhenian Sea","Apennines"],
 [38,28,15,"Aegean Sea","Taurus Mountains"],
 [31,35,42,"Dead Sea","Jordan Valley"],
 [34,44,14,"Tigris","Zagros Mountains"],
 [25,30,15,"Nile","Hejaz Mountains"]
] as const){
 const {v,unit}=mobile(lat,lon,z);
 const water=placeMapNames(world,v,unit,[],[],["water"]),mountains=placeMapNames(world,v,unit,[],[],["peak"]);
 assert(water.some(n=>n.name===expectedWater),`${lat},${lon}: ${expectedWater} absent: ${water.map(n=>n.name)}`);
 assert(mountains.some(n=>n.name===expectedRange),`${lat},${lon}: ${expectedRange} absent: ${mountains.map(n=>n.name)}`);
 assert(water.every(n=>n.kind==="water")&&mountains.every(n=>n.kind==="peak"||n.kind==="range"));
 assert.equal(new Set(water.map(n=>n.name)).size,water.length);
 assert.equal(placeMapNames(world,v,unit,[],[],[]).length,0);
 const tiles=terrainTiles(world,regional,v,unit,true);
 assert(tiles.length>0&&tiles.length<12);
 assert(tiles.every(t=>existsSync(`${regionalFolder}/${t.key}.webp`)));
}
assert(!regionalTerrainInView(world,mapViewportDefault));
assert(regionalTerrainInView(world,mobile(40,13,32).v));
assert(!regionalTerrainInView(world,mobile(45,-100,32).v));
assert(!physical.entries.some((n:{name:string})=>["Al Furat","Firat","Dicle"].includes(n.name)));
console.log(`AUS-280 regional terrain and label regressions: ${physical.entries.length} sourced physical names, ${regionalBytes} bytes.`);
