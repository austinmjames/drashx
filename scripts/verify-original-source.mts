import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {originalSourcePreferenceKey,parseOriginalEdition,parseOriginalRows,sourceEditionText} from "../lib/public-original-source";
import {readOriginalBundles,readReviewedOriginalManifest} from "../lib/bundled-original-editions";
import {findCatalogBook} from "../lib/scripture";

const text="בְּרֵאשִׁית · Ἐν ἀρχῇ";
const rows=[{osisId:"Gen.1.1",text}];
const bytes=Buffer.from(JSON.stringify(rows));const sha256=createHash("sha256").update(bytes).digest("hex");
const edition={slug:"fixture-source",title:"Synthetic source",version:"Test 1",language:"hbo",direction:"rtl",license:"public-domain",rights:"public-display-reviewed",territory:"worldwide-reviewed",alignment:"canonical-osis-reviewed",sourceUrl:"https://example.invalid/source",licenseUrl:"https://example.invalid/license",evidenceUrl:"https://example.invalid/evidence",attribution:"Synthetic fixture attribution",reviewedAt:"2026-12-22",books:[{slug:"genesis",sha256}]};
const canonical=new Set(["Gen.1.1","Gen.1.2"]);
assert(parseOriginalEdition(edition));
for(const changes of [{license:"cc-by-nc-4.0"},{rights:"unknown"},{territory:"unknown"},{alignment:"unverified"},{sourceUrl:"https://user:secret@example.invalid"},{licenseUrl:"http://example.invalid"},{evidenceUrl:""},{direction:"ltr"},{language:"und"},{reviewedAt:"2026-02-30"},{slug:"../path"},{books:[...edition.books,...edition.books]},{books:[{slug:"genesis",sha256:"bad"}]}])assert.equal(parseOriginalEdition({...edition,...changes}),null);
assert.equal(parseOriginalRows(rows,canonical)?.get("Gen.1.1"),text);
for(const value of [[...rows,...rows],[...rows,{osisId:"Matt.1.1",text:"cross book"}],[{osisId:"Gen.1.1",text:" "}],[{osisId:"Gen.1.2",text:"bad\u0000"}],[],{"Gen.1.1":text}])assert.equal(parseOriginalRows(value,canonical),null);
assert.notEqual(originalSourcePreferenceKey("genesis"),originalSourcePreferenceKey("genesis","project-a"));
assert.notEqual(originalSourcePreferenceKey("genesis","project-a"),originalSourcePreferenceKey("genesis","project-b"));
assert.equal(originalSourcePreferenceKey("../genesis"),null);
assert.equal(sourceEditionText(Object.create({"fixture-source":text}),"fixture-source"),undefined);
const root=await mkdtemp(path.join(os.tmpdir(),"dx-source-test-"));
try{
 const manifestFile=path.join(root,"manifest.json"),writeManifest=(editions:unknown[])=>writeFile(manifestFile,JSON.stringify({schemaVersion:1,editions}));
 await writeManifest([edition]);const manifest=readReviewedOriginalManifest(root);assert.equal(manifest.length,1);
 const book=findCatalogBook("genesis")!;
 assert.deepEqual(readOriginalBundles(book,canonical,manifest,root),[]);
 await mkdir(path.join(root,edition.slug));const file=path.join(root,edition.slug,"genesis.json");await writeFile(file,bytes);
 const bundles=readOriginalBundles(book,canonical,manifest,root);assert.equal(bundles[0].bodies.get("Gen.1.1"),text);assert.equal(bundles[0].bodies.has("Gen.1.2"),false);assert(!JSON.stringify(bundles[0].edition).includes("evidence"));assert.deepEqual(readOriginalBundles(findCatalogBook("matthew")!,canonical,manifest,root),[]);
 await writeFile(file,Buffer.from(JSON.stringify([{osisId:"Gen.1.1",text:"changed"}])));assert.deepEqual(readOriginalBundles(book,canonical,manifest,root),[]);
 await writeManifest([edition,edition]);assert.deepEqual(readReviewedOriginalManifest(root),[]);
 await writeManifest([edition,{...edition,license:"unknown"}]);assert.deepEqual(readReviewedOriginalManifest(root),[]);
 await writeManifest([{...edition,license:"unknown"}]);assert.deepEqual(readReviewedOriginalManifest(root),[]);
}finally{await rm(root,{recursive:true,force:true});}
console.log("Reviewed edition policy, exact digest/alignment, unloaded/malformed exclusion, text and scope PASS");
