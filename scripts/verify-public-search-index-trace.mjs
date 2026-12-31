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

// AUS-276 is deliberately unmounted. A broad image-card trace used to copy
// all 22 source files into four unrelated functions. Keep the boundary
// explicit until the actual route/credentials/activation are separately reviewed.
const mcpFile = /(?:^|\/)(?:lib\/mcp-[^/]+\.(?:[cm]?ts|tsx|[cm]?js|jsx)|node_modules\/@modelcontextprotocol\/sdk(?:\/|$))/u;
const serverTraces = readdirSync(".next/server",{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile() && entry.name.endsWith(".nft.json"))
  .map(entry=>path.join(entry.parentPath??entry.path,entry.name));
const unexpected = serverTraces.flatMap(file=>{
  const trace=JSON.parse(readFileSync(file,"utf8"));
  return trace.files.filter(entry=>mcpFile.test(path.resolve(path.dirname(file),entry).replaceAll("\\","/"))).map(entry=>({file,entry}));
});
assert.deepEqual(unexpected,[],"Unmounted MCP source/SDK must not be in any deployed server function trace.");
const appPaths=Object.keys(JSON.parse(readFileSync(".next/server/app-paths-manifest.json","utf8")))
  .map(route=>"/"+route.split("/").filter(segment=>segment&&!segment.startsWith("(")&&!segment.startsWith("@")).join("/"));
assert(!appPaths.some(route=>/^\/(?:api\/mcp|oauth\/(?:authorize|token)|\.well-known\/oauth-(?:authorization-server|protected-resource))(?:\/|$)/u.test(route)),
  "MCP/OAuth routes must remain unmounted until separately reviewed.");
const privateMarkers=["DRASHX_MCP_EXECUTOR_DSN","DRASHX_MCP_CONSENT_HMAC_KEY","mcp_register_consent_intent","drashx_mcp_executor"];
for (const root of [".next/static",".next/server"]) for (const entry of readdirSync(root,{recursive:true,withFileTypes:true})) {
  if(!entry.isFile()||!entry.name.endsWith(".js"))continue;
  const content=readFileSync(path.join(entry.parentPath??entry.path,entry.name),"utf8");
  assert(!privateMarkers.some(marker=>content.includes(marker)),"Private MCP identifiers cannot enter any compiled application bundle.");
}
console.log("Unmounted MCP sources/SDK absent from server traces, routes and compiled bundles.");
