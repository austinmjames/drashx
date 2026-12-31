import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {McpConsentReviewCard} from "../lib/mcp-consent-review";
import type {ConsentReview} from "../lib/mcp-consent-handler";
const token="abc."+"A".repeat(43);
const review:ConsentReview={token,clientLabel:"Synthetic <client>",projectId:42,scopes:["scripture:read","draft:commentary","draft:translation"]};
const html=renderToStaticMarkup(<McpConsentReviewCard review={review} project={{id:42,title:"Synthetic <private> project"}}/>);
assert(html.includes("Synthetic &lt;client&gt;"));assert(html.includes("Synthetic &lt;private&gt; project"));
assert(html.includes('action="/oauth/consent"'));assert(html.includes('method="post"'));assert(html.includes('type="hidden" name="intent"'));assert(html.includes(token));
assert(/<button[^>]*value="deny"[^>]*name="decision"/.test(html));assert(/<button[^>]*value="approve"[^>]*name="decision"/.test(html));assert(html.indexOf('value="deny"')<html.indexOf('value="approve"'));
assert(html.includes("Create unverified commentary drafts"));assert(html.includes("Create unverified translation drafts"));assert(html.includes("cannot read your private manuscript, overwrite your writing, or publish anything"));
assert(!html.includes('name="projectId"'));assert(!html.includes('name="state"'));assert(!html.includes("autofocus"));assert(!html.includes("<img"));assert(!html.includes("http://")&&!html.includes("https://"));
const publicOnly=renderToStaticMarkup(<McpConsentReviewCard review={{...review,projectId:null,scopes:["scripture:read"]}} project={null}/>);
assert(publicOnly.includes("No project access"));assert(!publicOnly.includes("Create unverified commentary"));assert(publicOnly.includes("Allow access"));
for(const [r,project] of [[review,{id:43,title:"Wrong project"}],[review,null],[{...review,scopes:["scripture:read"]},null],[{...review,scopes:["draft:commentary","draft:commentary"]},{id:42,title:"Test"}],[{...review,token:"bad"},{id:42,title:"Test"}]] as Array<[ConsentReview,{id:number;title:string}|null]>){
 const fail=renderToStaticMarkup(<McpConsentReviewCard review={r} project={project}/>);assert(fail.includes("Connection unavailable"));assert(!fail.includes("<form"));assert(!fail.includes(token));
}
console.log("Unmounted MCP consent review card PASS: explicit safe deny/approve, escaped client/project, exact permissions, no raw state/actor/redirect or external assets, fails closed on invalid project.");
