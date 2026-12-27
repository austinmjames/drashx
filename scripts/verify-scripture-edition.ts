import assert from "node:assert/strict";
import {decodeEditionChapter,editionDisplayUnits} from "../lib/scripture-edition";
const fixture={
 edition:{slug:"dxt-2026",title:"DXT 2026",license:"public-domain",attribution:"Test attribution",sourceUrl:"https://example.test/source"},
 chapter:{key:"c",label:"Chapter 1",heading:"Editorial heading"},
 units:[
  {id:"u1",number:1,ref:"Book 1:1",body:"Source unit one",alignment:"mapped",variantNote:null,
   anchors:[{osisId:"Gen.1.2",ordinal:2,original:"Text two",omitted:false},{osisId:"Gen.1.1",ordinal:1,original:"Text one",omitted:false}],
   notes:[{id:"n2",ordinal:2,label:null,type:"history",body:"Second note",sources:[]},{id:"n1",ordinal:1,label:"Source",type:"variant",body:"First note",sources:["Reference"]}]},
  {id:"u2",number:2,ref:"Book 1:2",body:"Source split",alignment:"mapped",variantNote:null,
   anchors:[{osisId:"Gen.1.2",ordinal:1,original:"Text two",omitted:false}],notes:[]},
  {id:"u3",number:3,ref:"Book 1:3",body:"Traditional variant",alignment:"variant",variantNote:"No independent source anchor",anchors:[],notes:[]},
  {id:"u4",number:4,ref:"Book 1:4",body:"Variant in another edition",alignment:"variant",variantNote:"Absent in base text",anchors:[{osisId:"Gen.1.4",ordinal:1,original:"",omitted:true}],notes:[]},
 ],
};
const decoded=decodeEditionChapter(fixture);assert(decoded);
assert.equal(decoded.units.length,4);assert.equal(decoded.units[0].notes[0].id,"n1");
const display=editionDisplayUnits(decoded);
assert.equal(display[0].anchors[0].osisId,"Gen.1.1");
assert.equal(display[0].anchors[1].repeat,false);
assert.equal(display[1].anchors[0].repeat,true);
assert.equal(display[1].anchors[0].firstUnitRef,"Book 1:1");
assert.deepEqual(display[2].anchors,[]);assert.equal(display[3].anchors[0].omitted,true);
const reject=(modify:(draft:typeof fixture)=>void)=>{const draft=structuredClone(fixture);modify(draft);assert.equal(decodeEditionChapter(draft),null);};
reject(x=>x.edition.sourceUrl="https://drive.google.com/file/d/private");
reject(x=>x.edition.sourceUrl="javascript:alert(1)");
reject(x=>x.edition.license="not-cleared");
reject(x=>x.units[1].id="u1");
reject(x=>x.units[1].number=1);
reject(x=>x.units[0].anchors[1].ordinal=2);
reject(x=>x.units[0].anchors[0].osisId="Gen.1.1");
reject(x=>x.units[0].notes[1].id="n2");
reject(x=>x.units[0].notes[1].ordinal=2);
reject(x=>x.units[1].anchors=[]);
reject(x=>x.units[1].anchors=[{osisId:"Gen.1.2",ordinal:1,original:"",omitted:true}]);
reject(x=>x.units[2].variantNote=null);
reject(x=>x.units[3].anchors[0].original="invented original");
const headingFixture={...fixture,chapter:{...fixture.chapter,headingAnchors:[
 {osisId:"Gen.1.6",ordinal:2,original:"Heading second",omitted:false},
 {osisId:"Gen.1.5",ordinal:1,original:"Heading first",omitted:false}
]}};
assert.deepEqual(decodeEditionChapter(headingFixture)?.chapter.headingAnchors?.map(x=>x.osisId),["Gen.1.5","Gen.1.6"]);
for(const mutate of [
 (x:typeof headingFixture)=>{x.chapter.headingAnchors[0].osisId="Gen.1.1";},
 (x:typeof headingFixture)=>{x.chapter.headingAnchors[0].osisId="Gen.1.5";},
 (x:typeof headingFixture)=>{x.chapter.headingAnchors[0].ordinal=3;},
 (x:typeof headingFixture)=>{x.chapter.headingAnchors[0].omitted=true;},
 (x:typeof headingFixture)=>{x.chapter.headingAnchors[0].original="";}
]){const test=structuredClone(headingFixture);mutate(test);assert.equal(decodeEditionChapter(test),null);}
assert.equal(decodeEditionChapter({...headingFixture,chapter:{...headingFixture.chapter,heading:null}}),null);
console.log("Edition reader: source order, many-to-many anchors, explicit absent source, notes and fail-closed validation PASS");
