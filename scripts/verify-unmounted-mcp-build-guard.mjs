import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const guard=fileURLToPath(new URL("./verify-public-search-index-trace.mjs",import.meta.url));
const root=mkdtempSync(path.join(tmpdir(),"drashx-mcp-trace-"));
const trace=path.join(root,".next/server/app/api/search/route.js.nft.json");
const card=path.join(root,".next/server/app/people/[handle]/card.png/route.js.nft.json");
const manifest=path.join(root,".next/server/app-paths-manifest.json");
const client=path.join(root,".next/static/chunks/client.js");
const server=path.join(root,".next/server/chunks/server.js");
function write(file,value){mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file,value);}
function setCard(...paths){write(card,JSON.stringify({files:paths.map(p=>path.relative(path.dirname(card),path.join(root,p)))}));}
function run(){return spawnSync(process.execPath,[guard],{cwd:root,encoding:"utf8",timeout:10000});}
function refused(message){const result=run();assert.notEqual(result.status,0,message);assert.match(result.stderr,message);}
try {
  write(trace,JSON.stringify({files:[path.relative(path.dirname(trace),path.join(root,"server-data/scripture-search-en-v1.json.gz"))]}));
  setCard("public/fonts/NotoNaskhArabic-Regular.ttf");
  write(manifest,JSON.stringify({"/people/[handle]/card.png/route":"card.js"}));
  write(client,"export const value = 'harmless';");
  write(server,"exports.value='harmless';");
  assert.equal(run().status,0,"expected private search artifact and local card font pass");
  setCard("public/fonts/NotoNaskhArabic-Regular.ttf","lib/mcp-consent-handler.ts");
  refused(/Unmounted MCP source\/SDK/);
  setCard("node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js");
  refused(/Unmounted MCP source\/SDK/);
  setCard("public/fonts/NotoNaskhArabic-Regular.ttf");
  for(const route of ["/(hidden)/api/mcp/route","/.well-known/oauth-authorization-server/route","/.well-known/oauth-protected-resource/route","/oauth/token/route"]){
    write(manifest,JSON.stringify({[route]:"unexpected.js"}));
    refused(/MCP\/OAuth routes must remain unmounted/);
  }
  write(manifest,"{}");
  write(client,"export const bad='DRASHX_MCP_EXECUTOR_DSN';");
  refused(/Private MCP identifiers/);
  write(client,"export const value='harmless';");
  write(server,"exports.bad='mcp_register_consent_intent';");
  refused(/Private MCP identifiers/);
  write(server,"exports.value='harmless';");
  assert.equal(run().status,0,"corrected fixture passes");
  console.log("Unmounted MCP build guard: source/SDK trace, grouped endpoint/metadata, server/browser marker refusals and expected search/font trace PASS.");
} finally {rmSync(root,{recursive:true,force:true});}
