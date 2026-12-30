import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const artifact = "server-data/scripture-search-en-v1.json.gz";
const traces = readdirSync(".next/server",{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile() && entry.name.endsWith(".nft.json"))
  .map(entry=>path.join(entry.parentPath??entry.path,entry.name))
  .filter(file=>{
    const trace=JSON.parse(readFileSync(file,"utf8"));
    return trace.files.some(entry=>path.resolve(path.dirname(file),entry)===path.resolve(artifact));
  })
  .map(file=>file.replaceAll("\\","/")).sort();
assert.deepEqual(traces,[".next/server/app/api/search/route.js.nft.json"],
  "The generated search index must not be duplicated into other server bundles.");
console.log("Generated public-text index traced only by /api/search.");
