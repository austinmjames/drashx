import assert from "node:assert/strict";
import {namedComparisonChoice,namedComparisonCells} from "../lib/named-translation-comparison";
import type {NamedProjectTranslation} from "../lib/named-project-translations";
const ed:NamedProjectTranslation={workId:2,workSlug:"tanakh",workTitle:"Hebrew Bible",editionId:3,name:"Fixture",revision:1,baseEdition:"standard",originalSlug:"jps-1917",legacy:false,consistent:true};
const choice=namedComparisonChoice(1,2,"tanakh","standard",ed)!;
assert.equal(choice.slug,"named-1-2-3-jps-1917");
const withMetadata=namedComparisonChoice(1,2,"tanakh","standard",{...ed,abbreviation:"FT",editionYear:2026})!;assert.equal(withMetadata.slug,choice.slug);assert.equal(withMetadata.title,"Fixture (FT 2026) ↔ JPS 1917");assert.equal(withMetadata.compactTitle,"FT 2026 ↔ JPS 1917");assert.equal(withMetadata.workingTitle,"Fixture (FT 2026)");
assert.equal(namedComparisonChoice(1,2,"tanakh","standard",{...ed,name:"Renamed"})?.slug,choice.slug);
assert.notEqual(namedComparisonChoice(8,2,"tanakh","standard",ed)?.slug,choice.slug);
for(const x of [{...ed,editionId:null},{...ed,workId:8},{...ed,workSlug:"nt" as const},{...ed,consistent:false},{...ed,baseEdition:"asv-1901" as const}])assert.equal(namedComparisonChoice(1,2,"tanakh","standard",x),undefined);
const result=namedComparisonCells("Gen",1,[
 {osisId:"Gen.1.1",number:1,translation:"Original",hasProjectVerse:true,edited:"עריכה λόγος"},
 {osisId:"Gen.1.2",number:2,translation:"Original",hasProjectVerse:true},
 {osisId:"Gen.1.3",number:3,translation:"",hasProjectVerse:true},
 {osisId:"Gen.1.4",number:4,translation:"Original",hasProjectVerse:false},
 {osisId:"Matt.1.5",number:5,translation:"Other category",hasProjectVerse:true},
 {osisId:"Gen.1.6",number:6,translation:"Original",hasProjectVerse:true},
 {osisId:"Gen.1.6",number:6,translation:"Ambiguous",hasProjectVerse:true},
 {osisId:"Gen.1.7",number:7,translation:"",hasProjectVerse:true,edited:"New text"},
]);
assert.deepEqual(result.get("Gen.1.1"),{status:"edited",source:"Original",difference:"different"});
assert.deepEqual(result.get("Gen.1.2"),{status:"unedited",source:"Original",difference:"same"});
assert.deepEqual(result.get("Gen.1.3"),{status:"missing"});
assert.deepEqual(result.get("Gen.1.4"),{status:"missing",source:"Original"});
assert(!result.has("Matt.1.5")&&!result.has("Gen.1.6"));
assert.equal(result.get("Gen.1.7")?.status,"edited");
assert.equal(result.get("Gen.1.7")?.source,undefined);
console.log("Named comparison identity, exact chapter alignment, missing source and ambiguity PASS");
