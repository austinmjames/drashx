import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {validatePinnedMcpCimd,type McpCimdPolicy,type McpCimdSnapshot} from "../lib/mcp-cimd-contract";
import {mcpAuthorizationServerMetadata} from "../lib/mcp-token-handler";
const now=1700000000000,documentUrl="https://client.example.invalid/oauth/client.json",callback="https://client.example.invalid/cb?tenant=approved",internalId="00000000-0000-4000-8000-000000000001";
const policy:McpCimdPolicy={internalId,documentUrl,reviewedName:"Synthetic research application",redirectUris:[callback],scopes:["scripture:read","draft:commentary"]};
const metadata={client_id:documentUrl,client_name:policy.reviewedName,redirect_uris:[callback,"https://another.example.invalid/unreviewed"],
 application_type:"web",grant_types:["authorization_code","refresh_token"],response_types:["code"],
 token_endpoint_auth_methods_supported:["none","private_key_jwt"],token_endpoint_auth_method:"private_key_jwt",
 jwks_uri:"https://client.example.invalid/oauth/jwks.json",logo_uri:"https://tracking.example.invalid/logo.png",
 scope:"private:user-data admin publish"};
function snapshot(value:unknown=metadata,over:Partial<McpCimdSnapshot>={}):McpCimdSnapshot{
 return {requestedUrl:documentUrl,responseUrl:documentUrl,status:200,contentType:"application/json;charset=utf-8",bytes:Buffer.from(JSON.stringify(value)),fetchedAt:now,cacheControl:"public, max-age=600",ageSeconds:0,...over};
}
const accepted=validatePinnedMcpCimd([policy],documentUrl,snapshot(),now);assert.equal(accepted.status,"accepted");if(accepted.status!=="accepted")throw Error("expected");
assert.deepEqual(accepted.candidate,{internalId,externalClientId:documentUrl,clientHostname:"client.example.invalid",reviewedName:policy.reviewedName,
 redirectUris:[callback],scopes:["scripture:read","draft:commentary"],tokenEndpointAuthMethod:"none",supportsRefresh:true,
 documentHash:"sha256:"+createHash("sha256").update(snapshot().bytes).digest("hex"),fetchedAt:now,cacheUntil:now+600000,cacheable:true});
assert(!JSON.stringify(accepted).includes("tracking.example")&&!JSON.stringify(accepted).includes("another.example")&&!JSON.stringify(accepted).includes("private:user-data")&&!JSON.stringify(accepted).includes("jwks_uri"));
for(const url of ["https://client.example.invalid/oauth/client.json?x=1","https://client.example.invalid/oauth/client.json#","https://client.example.invalid:443/oauth/client.json","https://client.example.invalid:8443/oauth/client.json","https://client.example.invalid/a/../oauth/client.json","https://client.example.invalid/oauth/%2e%2e/client.json","https://client.example.invalid/oauth/other.json",internalId,"https://localhost/client.json","https://foo.local/client.json","https://127.0.0.1/client.json","https://0x7f000001/client.json","https://[::1]/client.json","https://169.254.169.254/client.json","https://www.drashx.com/oauth","https://fhgjpkyjwnxysijcwjwl.supabase.co/auth/v1","https://user@client.example.invalid/oauth/client.json","https://client.example.invalid/","http://client.example.invalid/oauth/client.json"]){
 assert.equal(validatePinnedMcpCimd([policy],url,snapshot(),now).status,"unapproved",url);
}
assert.equal(validatePinnedMcpCimd([policy,policy],documentUrl,snapshot(),now).status,"unapproved");
assert.equal(validatePinnedMcpCimd([policy,{...policy,documentUrl:"https://other.example.invalid/client.json"}],documentUrl,snapshot(),now).status,"unapproved");
assert.equal(validatePinnedMcpCimd([{...policy,redirectUris:["https://client.example.invalid/r/*"]}],documentUrl,snapshot(),now).status,"unapproved");
for(const over of [{requestedUrl:"https://other.example.invalid/client.json"},{responseUrl:"https://other.example.invalid/client.json"},{status:302},{status:403},{contentType:"text/html"},{bytes:Buffer.alloc(5121)},{bytes:Uint8Array.of(0xff,0xfe)}]){
 assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,over),now).status,"invalid");
}
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot({...metadata,client_id:"https://other.example.invalid/client.json"}),now).status,"identity_mismatch");
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot({...metadata,client_id:undefined}),now).status,"invalid");
for(const bad of [
 {...metadata,client_name:"Impostor"},
 {...metadata,redirect_uris:["https://client.example.invalid/unreviewed"]},
 {...metadata,redirect_uris:[callback,"https://client.example.invalid/cb#"]},
 {...metadata,redirect_uris:[callback,"https://client.example.invalid/cb?state=x"]},
 {...metadata,redirect_uris:[callback,"https://*.example.invalid/cb"]},
 {...metadata,redirect_uris:[callback,"https://127.0.0.1/cb"]},
 {...metadata,redirect_uris:[callback,"https://host.local/cb"]},
 {...metadata,jwks_uri:"https://169.254.169.254/jwks"},
 {...metadata,redirect_uris:[callback,callback]},
 {...metadata,token_endpoint_auth_methods_supported:["private_key_jwt"]},
 {...metadata,token_endpoint_auth_methods_supported:["none","client_secret_basic"],token_endpoint_auth_method:"none"},
 {...metadata,token_endpoint_auth_methods_supported:["none"],token_endpoint_auth_method:"private_key_jwt"},
 {...metadata,token_endpoint_auth_method:"client_secret_post"},
 {...metadata,token_endpoint_auth_methods_supported:undefined,token_endpoint_auth_method:"private_key_jwt"},
 {...metadata,client_secret:"synthetic-forbidden"},
 {...metadata,client_secret_expires_at:0},
 {...metadata,software_statement:"not-supported"},
 {...metadata,jwks_uri:undefined,jwks:{keys:[{kty:"RSA",n:"public",e:"public",d:"private"}]}},
 {...metadata,jwks:{keys:[{kty:"RSA",n:"public",e:"public"}]}},
 {...metadata,application_type:"native"},
 {...metadata,response_types:["token"]},
 {...metadata,grant_types:["client_credentials"]},
]){
 assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(bad),now).status,"invalid");
}
const duplicate=JSON.stringify(metadata).replace('"client_id":','"client_id":"https://evil.example.invalid/x","client_\\u0069d":');
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{bytes:Buffer.from(duplicate)}),now).status,"invalid");
const nested=JSON.stringify(metadata).replace(/}$/,',"ignored":{"a":1,"\\u0061":2}}');
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{bytes:Buffer.from(nested)}),now).status,"invalid");
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot({...metadata,ignored:Array.from({length:320},()=>0)}),now).status,"invalid");
const minimal={client_id:documentUrl,client_name:policy.reviewedName,redirect_uris:[callback]};
const noMethods=validatePinnedMcpCimd([policy],documentUrl,snapshot(minimal),now);assert(noMethods.status==="accepted"&&!noMethods.candidate.supportsRefresh);
const legacy=validatePinnedMcpCimd([policy],documentUrl,snapshot({...minimal,token_endpoint_auth_method:"none"}),now);assert(legacy.status==="accepted");
const age=validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{cacheControl:"max-age=99999999",ageSeconds:100}),now);assert(age.status==="accepted"&&age.candidate.cacheUntil===now+3500000);
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{cacheControl:"max-age=0, max-age=600"}),now).status,"stale");
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{cacheControl:"max-age=60",ageSeconds:60}),now).status,"stale");
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{fetchedAt:now+1}),now).status,"stale");
for(const cacheControl of ["no-store","no-cache","private","max-age=0"]){
 const once=validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{cacheControl}),now+1000);assert(once.status==="accepted"&&!once.candidate.cacheable&&once.candidate.cacheUntil===now);
 assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(metadata,{cacheControl}),now+5001).status,"stale");
}
assert.equal(validatePinnedMcpCimd([policy],documentUrl,snapshot(),now+600000).status,"stale");
assert(!Object.hasOwn(mcpAuthorizationServerMetadata("https://www.drashx.com")!,"client_id_metadata_document_supported"),"No CIMD advertisement until actual approved transport");
console.log("Pinned CIMD candidate contract PASS: exact approved URL/ID and internal UUID, no request-driven fetch, strict bounded duplicate-free JSON, public auth only, exact callback subset and local scopes, no secret/key fetching, freshness/cache controls, terminal identity mismatch distinguished, no capability advertisement.");
