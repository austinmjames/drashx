import assert from "node:assert/strict";
import {removePoint,routeSegments,emptyMap,type MapDocument,type Route} from "../lib/project-maps";
const doc:MapDocument={points:[{id:"a",kind:"custom",label:"A",note:"",icon:"pin",latitude:31,longitude:35,certainty:"approximate",source:""},{id:"b",kind:"custom",label:"B",note:"",icon:"pin",latitude:32,longitude:35,certainty:"user-entered",source:""}],routes:[{id:"r",label:"Route",waypoints:["a","b"],style:"dash",note:""}]};
assert.equal(removePoint(doc,"a").routes.length,0);
assert.equal(doc.points.length,2);assert.deepEqual(emptyMap(),{points:[],routes:[]});
const route:Route={id:"r",label:"test",style:"dot",note:"",waypoints:["a","b","missing","c","d"]};
assert.deepEqual(routeSegments(route,new Map([["a",[0,0]],["b",[1,1]],["c",[3,3]],["d",[4,4]]])),[[[0,0],[1,1]],[[3,3],[4,4]]]);
console.log("Project maps: immutable edits and unknown route gap preservation PASS");
