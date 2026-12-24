import assert from "node:assert/strict";
import {validatePeoplePlaces,validCatalogCitation} from "../lib/research-catalog-metadata";
const citation={title:"Fictional reference",version:"fixture v1",attribution:"Fictional author",license:"fixture-only",rightsEvidence:"permission evidence fixture",url:"https://example.invalid/source"};
const person={id:"person:example",kind:"person",name:"מֹשֶׁה",citation};
const place={id:"place:example",kind:"place",name:"Ἱεροσόλυμα",latitude:31.7,longitude:35.2,citation};
assert.deepEqual(validatePeoplePlaces([person,place]),[]);
assert.deepEqual(validatePeoplePlaces([{...place,latitude:-90,longitude:180}]),[]);
assert.deepEqual(validatePeoplePlaces([person,person]),[{path:"[1].id",code:"duplicate-id"}]);
for(const value of [{...person,id:"place:example"},{...person,id:"person:../bad"},{...person,id:"bad"},{...person,kind:"animal"},{...person,name:" "},{...person,citation:null},{...person,citation:{...citation,rightsEvidence:""}},{...person,citation:{...citation,url:"javascript:alert(1)"}},{...person,citation:{...citation,url:"https://user:password@example.invalid"}},{...place,latitude:91},{...place,longitude:181},{...place,latitude:NaN},{...place,latitude:Infinity},{...place,longitude:undefined}])assert.ok(validatePeoplePlaces([value]).length>0);
assert.deepEqual(validatePeoplePlaces(null),[{path:"$",code:"array-required"}]);
assert.deepEqual(validatePeoplePlaces([null]),[{path:"[0]",code:"record-required"}]);
assert.equal(validCatalogCitation({...citation,url:undefined}),true);
assert.equal(validCatalogCitation({...citation,version:""}),false);
console.log("People/places: synthetic stable IDs, citation completeness, coordinate boundaries and duplicate detection.");

import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {entityIdPattern,entityHref,entityIdFromSlug,normalizeEntityQuery,type ResearchCatalog} from "../lib/research-entities";
import type {BookFile,TextCatalog} from "./text-types";
const actual=JSON.parse(gunzipSync(readFileSync("data/research/entities.json.gz")).toString()) as ResearchCatalog;
assert.equal(actual.schemaVersion,1);
assert.equal(actual.stats.people,3129);assert.equal(actual.stats.places,996);
assert.equal(actual.entities.length,actual.stats.people+actual.stats.places);
assert.deepEqual(validatePeoplePlaces(actual.entities.map(entity=>({...entity,citation:actual.sources.step}))),[]);
assert.ok(Object.values(actual.sources).every(validCatalogCitation));
const catalog=JSON.parse(readFileSync("data/texts/catalog.json","utf8")) as TextCatalog;
const canon=new Set(catalog.books.flatMap(book=>(JSON.parse(readFileSync("data/texts/"+book.work+"/"+book.slug+".json","utf8")) as BookFile).verses.filter(verse=>!verse.omittedInBase).map(verse=>verse.osisId)));
let refCount=0,points=0,linked=0,unmapped=0;
for(const entity of actual.entities){
 assert(entityIdPattern.test(entity.id));assert.equal(entityHref(entity.id).slice(0,24),"/research/people-places/");assert.equal(entityIdFromSlug(entityHref(entity.id).split("/").at(-1)!),entity.id);
 assert.equal(new Set(entity.references.map(ref=>ref[1])).size,entity.references.length);
 for(const [source,anchor] of entity.references){assert(/^[1-3]?[A-Za-z]{2,6}\.\d{1,3}\.\d{1,3}[a-z]?$/.test(source));assert(canon.has(anchor),source+" canonical anchor must exist");refCount++;}
 unmapped+=entity.unmappedReferences;
 if(entity.geography){linked++;assert.equal(entity.kind,"place");assert(/^a[0-9a-f]{6,12}$/.test(entity.geography.id));assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entity.geography.slug));
  assert(new Set(entity.geography.locations.map(point=>point.modernId)).size===entity.geography.locations.length);
  if(entity.geography.locations.length)points++;
  for(const point of entity.geography.locations)assert(validCatalogCitation(actual.sources.coordinates)&&/^Q[1-9][0-9]*$/.test(point.wikidataId)&&Number.isFinite(point.latitude)&&Math.abs(point.latitude)<=90&&Number.isFinite(point.longitude)&&Math.abs(point.longitude)<=180);
 }
}
assert.equal(refCount,actual.stats.exactReferences);assert.equal(unmapped,actual.stats.unmappedReferences);assert.equal(linked,actual.stats.placesLinked);assert.equal(points,actual.stats.placesWithPoints);
assert.equal(actual.entities.filter(e=>e.name==="Mary"&&e.kind==="person").length,5);
assert.equal(actual.entities.filter(e=>e.name==="Bethlehem"&&e.kind==="place").length,2);
assert.deepEqual(actual.entities.find(e=>e.sourceKey==="Abdi@1Ch.6.44")?.references,[["1Ch.6.44","1Chr.6.29"]]);
const bethlehem=actual.entities.find(e=>e.sourceKey==="Bethlehem@Gen.35.16-Jhn");
assert.equal(bethlehem?.geography?.name,"Bethlehem 1");assert.equal(bethlehem?.geography?.locations[0].wikidataId,"Q194504");
const capernaum=actual.entities.find(e=>e.name==="Capernaum");assert.equal(capernaum?.geography?.locations.length,2,"Disputed candidates remain distinct");
const jerusalem=actual.entities.find(e=>e.name==="Jerusalem");assert.equal(jerusalem?.geography?.name,"Jerusalem");assert.equal(jerusalem?.geography?.locations.length,0,"Excluded non-CC0 coordinate source");
assert.equal(normalizeEntityQuery("מֹשֶׁה"),normalizeEntityQuery("משה"));
assert.equal(normalizeEntityQuery("Ἰησοῦς"),normalizeEntityQuery("Ιησους"));
assert.equal(normalizeEntityQuery("Beth-gader"),normalizeEntityQuery("Beth Gader"));
const entityJson=JSON.stringify(actual.entities);assert(!entityJson.includes("google.com/maps"));assert(!entityJson.includes("palopenmaps.org"));assert(!entityJson.includes("below this, is PRIVATE"));assert(!entityJson.includes("@Article="));
console.log("Licensed source projection: 4,125 distinct identities; all canonical anchors verified; numbering differences, namesakes, exact geography crosswalk, provenance and uncertainty PASS");

import {researchNameLabel,researchReferenceLabel,normalizeResearchDisplayQuery} from "../lib/research-display";
import {parseReference} from "../lib/references";
import {resourceSearch} from "../lib/resource-search";
import {mapEvidence,searchMapEvidence} from "../lib/project-maps";
import {createHash} from "node:crypto";
assert.equal(researchNameLabel("a_wife_of_Eliphaz"),"A wife of Eliphaz");
assert.equal(researchNameLabel("motherInLaw_of_Peter"),"Mother-in-law of Peter");
assert.equal(researchNameLabel("daughter1_of_Lot"),"Daughter 1 of Lot");
for(const name of ["מֹשֶׁה","Ἰησοῦς","Beth-gader","O’Connor"])assert.equal(researchNameLabel(name),name);
for(const entity of actual.entities){
 const label=researchNameLabel(entity.name);
 assert(!label.includes("_"));assert.equal(normalizeResearchDisplayQuery(label),normalizeResearchDisplayQuery(entity.name));
 for(const [source,anchor] of entity.references){
  const title=parseReference(anchor.split(".")[0])?.title;
  assert.equal(researchReferenceLabel(source),title+" "+source.split(".")[1]+":"+source.split(".")[2],source);
 }
}
assert.equal(researchReferenceLabel("1Ch.6.44"),"I Chronicles 6:44");
assert.equal(researchReferenceLabel("Psa.3.0a"),"Psalms 3:0a");
const wife=actual.entities[0], item={...wife,referenceCount:wife.references.length,hasLocations:false,firstReference:wife.references[0][0]};
for(const query of [wife.name,researchNameLabel(wife.name)]){
 const hit=resourceSearch(query,[item],true)[0];assert.equal(hit.href,entityHref(wife.id));assert.equal(hit.title,"A wife of Eliphaz");
}
const rawEvidence=mapEvidence(actual.entities);
assert.equal(createHash("sha256").update(JSON.stringify(rawEvidence)).digest("hex"),"a271260f23d5920f20421705b36eb018a5ede8b64662d88bbb670ab9d5476d21");
assert.deepEqual(searchMapEvidence(rawEvidence,"Caesarea_Philippi"),searchMapEvidence(rawEvidence,"Caesarea Philippi"));
console.log("Display formatting: all 4,125 names and source references, exact alias/raw search parity, stable evidence snapshot PASS");
