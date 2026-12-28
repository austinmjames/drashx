import assert from "node:assert/strict";
import { parseProjectTranslationBase, workingTranslation, readProjectTranslationSettings } from "../lib/project-translation-base";

assert.equal(parseProjectTranslationBase("asv"), undefined);
assert.equal(parseProjectTranslationBase("asv-1901"), "asv-1901");
assert.equal(workingTranslation("standard", "Standard", "ASV"), "Standard");
assert.equal(workingTranslation("asv-1901", "Standard", "ASV"), "ASV");
assert.equal(workingTranslation("asv-1901", "Standard", "  "), "Standard");
assert.equal(workingTranslation("asv-1901", "Standard", "ASV", "Project edit"), "Project edit");
assert.equal(workingTranslation("standard", "Standard", "ASV", "Project edit"), "Project edit");
assert.equal(parseProjectTranslationBase("dxt-2026"),"dxt-2026");
assert.equal(workingTranslation("dxt-2026","Standard","DXT"),"DXT");
assert.equal(workingTranslation("dxt-2026","Standard","DXT","Project edit"),"Project edit");
assert.throws(()=>workingTranslation("dxt-2026","Standard"),/selected DXT base/);
const mock=(result:unknown)=>({from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>result})})})}) as unknown as Parameters<typeof readProjectTranslationSettings>[0];
async function checks(){
 assert.deepEqual(await readProjectTranslationSettings(mock({data:{edition:"dxt-2026",locked_at:"2026-12-27"},error:null}),1),{edition:"dxt-2026",locked:true});
 assert.equal(await readProjectTranslationSettings(mock({data:null,error:{code:"42P01"}}),1),null);
 await assert.rejects(readProjectTranslationSettings(mock({data:null,error:{code:"500"}}),1),/could not be read/);
 console.log("Project/editor/export shared base precedence and fail-closed settings verified.");
}
void checks();
