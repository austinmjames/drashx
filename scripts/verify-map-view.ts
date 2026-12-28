import assert from "node:assert/strict";
import {mapViewStart,parseMapView} from "../lib/map-view";
for(const raw of [null,"","{","3","null"])assert.deepEqual(parseMapView(raw),mapViewStart);
assert.deepEqual(parseMapView('{"off":["water","terrain","other"],"panel":false,"at":{"zoom":30,"x":5,"y":7}}'),{off:["terrain","water"],panel:false,at:{zoom:30,x:5,y:7}});
for(const at of ['"x"','{"zoom":"9","x":1,"y":1}','{"zoom":4,"x":null,"y":1}','{"zoom":1,"x":1,"y":1}'])assert.equal(parseMapView(`{"at":${at}}`).at,null);
console.log("Remembered map view passed.");
