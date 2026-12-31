import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {McpProjectSelectionCard} from "../lib/mcp-project-selection-card";
import {beginMcpAuthorization,type ProjectSelection} from "../lib/mcp-project-selection";
import {mintMcpProjectSelection,verifyMcpProjectSelection,mintMcpConsentIntent,verifyMcpConsentIntent} from "../lib/mcp-consent-intent";
import {mcpPkceChallenge,type McpAuthorizationIntent} from "../lib/mcp-oauth-contract";
const key=new Uint8Array(32).fill(7),now=1700000000000,session={actorId:"00000000-0000-4000-8000-000000000001",sessionId:"00000000-0000-4000-8000-000000000002"},clientId="00000000-0000-4000-8000-000000000003";
const request:McpAuthorizationIntent={clientId,redirectUri:"https://review.example.invalid/cb",challenge:mcpPkceChallenge("x".repeat(64))!,state:"state-opaque",resource:"https://www.drashx.com/api/mcp",scopes:["scripture:read","draft:commentary"]};
const clients=[{id:clientId,displayName:"Synthetic client",redirectUris:[request.redirectUri],scopes:request.scopes}];
const minted=mintMcpProjectSelection(request,session,clients,key,now)!;assert(minted);
assert.deepEqual(verifyMcpProjectSelection(minted.token,session,clients,key,now),minted.claims);
assert.equal(verifyMcpProjectSelection(minted.token,session,clients,key,now+300000),null);
assert.equal(verifyMcpProjectSelection(minted.token,{...session,sessionId:clientId},clients,key,now),null);
assert.equal(verifyMcpProjectSelection(minted.token,session,[{...clients[0],displayName:"Renamed client"}],key,now),null);
assert.equal(verifyMcpProjectSelection(minted.token,session,clients,new Uint8Array(32),now),null);
assert.equal(verifyMcpConsentIntent(minted.token,session,clients,key,now),null);
const consent=mintMcpConsentIntent({request,session,projectId:42},clients,key,now)!;
assert.equal(verifyMcpProjectSelection(consent.token,session,clients,key,now),null);
assert.equal(mintMcpProjectSelection({...request,scopes:["scripture:read"]},session,clients,key,now),null);
// Public reading never consults or discloses a private project.
const readParams=new URLSearchParams({response_type:"code",client_id:clientId,redirect_uri:request.redirectUri,state:request.state,code_challenge:request.challenge,code_challenge_method:"S256",scope:"scripture:read",resource:request.resource});
let registered=0;
async function readOnly(){
 const publicReview=await beginMcpAuthorization(readParams,{clients,key,origin:"https://www.drashx.com",issuer:"https://www.drashx.com/oauth",
 currentSession:async()=>session,reserve:async()=>true,register:async(_hash,claims)=>{registered++;assert.equal(claims.projectId,null);assert.deepEqual(claims.request.scopes,["scripture:read"]);return true;},
 listProjects:async()=>{throw Error("read-only lookup");},readProject:async()=>{throw Error("read-only project");},complete:async()=>false,deny:async()=>false,now:()=>now});
 assert(publicReview?.kind==="review");assert.equal(publicReview.project,null);assert.equal(registered,1);
}
const readOnlyCheck=readOnly();
const page:ProjectSelection={kind:"selection",callbackOrigin:new URL(request.redirectUri).origin,token:minted.token,clientLabel:minted.claims.clientLabel,scopes:request.scopes,items:Array.from({length:24},(_,i)=>({id:i+1,title:i===0?"Synthetic <private> עברית":"Project "+(i+1)})),nextId:24,after:null};
const html=renderToStaticMarkup(<McpProjectSelectionCard page={page}/>);
assert(html.includes("Synthetic &lt;private&gt; עברית"));assert.equal((html.match(/type="radio"/g)??[]).length,24);assert(!/\bchecked(?:=|\s|>)/.test(html));
assert(html.includes("Review access")&&html.includes("More projects")&&html.includes("Cancel"));assert(!html.includes("First page"));
assert(!html.includes('name="state"')&&!html.includes('name="actor"')&&!html.includes('name="title"')&&!html.includes("<img"));
assert(html.indexOf("Review access")<html.indexOf("Cancel"));
const empty=renderToStaticMarkup(<McpProjectSelectionCard page={{...page,items:[],nextId:null,after:24}}/>);assert(empty.includes("No eligible private projects")&&empty.includes("First page"));assert(!empty.includes("Review access"));
for(const invalid of [{...page,token:"bad"},{...page,nextId:23},{...page,items:[{id:1,title:"Bad\u202e"}],nextId:null},{...page,items:[{id:2,title:"Second"},{id:1,title:"First"}],nextId:null}]){
 const markup=renderToStaticMarkup(<McpProjectSelectionCard page={invalid}/>);assert(markup.includes("Connection unavailable"));assert(!markup.includes("<form"));
}
readOnlyCheck.then(()=>console.log("MCP actor-scoped project selector PASS: distinct 5-minute MAC domain, stale session/label/expiry, no grant receipt, escaped compact explicit selection/paging/cancel.")).catch(error=>{console.error(error);process.exitCode=1;});
