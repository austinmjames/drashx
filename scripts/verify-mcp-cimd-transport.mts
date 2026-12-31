import assert from "node:assert/strict";
import type {PeerCertificate} from "node:tls";
import {publicMcpCimdAddress,pinnedMcpCimdHttpsOptions,resolvePinnedMcpCimd,type McpCimdDnsRecord,type McpCimdPinnedTarget} from "../lib/mcp-cimd-transport";
import type {McpCimdPolicy,McpCimdSnapshot} from "../lib/mcp-cimd-contract";
// Every DNS answer and response below is synthetic. No real DNS/TLS, URL
// fetch, provider registration or credential is used.
const now=1700000000000,documentUrl="https://client.example.invalid/oauth/client.json",callback="https://client.example.invalid/cb";
const policy:McpCimdPolicy={internalId:"00000000-0000-4000-8000-000000000001",documentUrl,reviewedName:"Synthetic",redirectUris:[callback],scopes:["scripture:read"]};
const metadata={client_id:documentUrl,client_name:"Synthetic",redirect_uris:[callback],token_endpoint_auth_method:"none",grant_types:["authorization_code","refresh_token"]};
const snap=(over:Partial<McpCimdSnapshot>={}):McpCimdSnapshot=>({requestedUrl:documentUrl,responseUrl:documentUrl,status:200,contentType:"application/json",bytes:Buffer.from(JSON.stringify(metadata)),fetchedAt:now,cacheControl:"max-age=300",ageSeconds:0,...over});
for(const ip of ["0.0.0.0","10.23.4.5","100.64.0.1","127.0.0.1","169.254.169.254","172.16.0.5","172.31.255.255","192.0.0.1","192.0.2.1","192.88.99.1","192.168.1.1","198.18.0.1","198.51.100.1","203.0.113.1","224.0.0.1","240.0.0.1","255.255.255.255","0x7f000001","127.1","garbage"])assert(!publicMcpCimdAddress({address:ip,family:4}),ip);
for(const ip of ["::","::1","::ffff:127.0.0.1","64:ff9b::a00:1","fc00::1","fd12::1","fe80::1","fe80::1%eth0","ff02::1","2001::1","2001:db8::1","2002:c0a8:101::1","3fff::1"])assert(!publicMcpCimdAddress({address:ip,family:6}),ip);
for(const record of [{address:"8.8.8.8",family:4},{address:"1.1.1.1",family:4},{address:"2001:4860:4860::8888",family:6},{address:"2606:4700:4700::1111",family:6}])assert(publicMcpCimdAddress(record));
assert(!publicMcpCimdAddress({address:"8.8.8.8",family:6}));assert(!publicMcpCimdAddress({address:"2001:4860::1",family:4}));
let dns=0,requests=0,answers:readonly McpCimdDnsRecord[]=[{address:"2001:4860:4860::8888",family:6},{address:"8.8.8.8",family:4}],response:McpCimdSnapshot|null=snap(),observed:McpCimdPinnedTarget|undefined;
const deps={lookup:async(host:string)=>{dns++;assert.equal(host,"client.example.invalid");return answers;},
 request:async(target:McpCimdPinnedTarget)=>{requests++;observed=target;return response;},now:()=>now};
for(const id of ["https://other.example.invalid/client.json","https://client.example.invalid/oauth/client.json?x=1","https://127.0.0.1/metadata","https://client.example.invalid/oauth/client.json#"])assert.equal((await resolvePinnedMcpCimd([policy],id,deps)).status,"unapproved");
assert.equal(dns,0);assert.equal(requests,0);
assert.equal((await resolvePinnedMcpCimd([policy,policy],documentUrl,deps)).status,"unapproved");assert.equal(dns,0);
for(const records of [[],[{address:"127.0.0.1",family:4}],[{address:"8.8.8.8",family:4},{address:"169.254.169.254",family:4}],[{address:"2606:4700::1111",family:6},{address:"fc00::1",family:6}],Array.from({length:9},(_,i)=>({address:"8.8.8."+i,family:4}))]){
 answers=records;assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,deps)).status,"unavailable");
}
assert.equal(requests,0);
answers=[{address:"2001:4860:4860::8888",family:6},{address:"8.8.8.8",family:4}];
const accepted=await resolvePinnedMcpCimd([policy],documentUrl,deps);assert.equal(accepted.status,"accepted");
assert(observed);assert.equal(observed.url,documentUrl);assert.equal(observed.hostname,"client.example.invalid");assert.equal(observed.address,"8.8.8.8");assert.equal(observed.family,4);assert(Object.isFrozen(observed));assert(observed.deadlineMs>0&&observed.deadlineMs<=3000);
const opts=pinnedMcpCimdHttpsOptions(observed);assert(opts);
assert.equal(opts.hostname,"8.8.8.8");assert.equal(opts.servername,"client.example.invalid");assert.equal(opts.port,443);assert.equal(opts.family,4);assert.equal(opts.path,"/oauth/client.json");
assert.equal(opts.rejectUnauthorized,true);assert.equal(opts.minVersion,"TLSv1.2");assert.equal(opts.agent,false);assert.equal(opts.method,"GET");
assert.deepEqual(opts.headers,{Host:"client.example.invalid",Accept:"application/json","Accept-Encoding":"identity",Connection:"close"});
assert.equal(typeof opts.checkServerIdentity,"function");
const matchCert={subject:{CN:"client.example.invalid"},subjectaltname:"DNS:client.example.invalid"} as PeerCertificate;
const wrongCert={subject:{CN:"wrong.example.invalid"},subjectaltname:"DNS:wrong.example.invalid"} as PeerCertificate;
assert.equal(opts.checkServerIdentity!("8.8.8.8",matchCert),undefined);
assert(opts.checkServerIdentity!("8.8.8.8",wrongCert) instanceof Error);
for(const invalid of [{...observed,address:"127.0.0.1"},{...observed,hostname:"evil.example.invalid"},{...observed,url:documentUrl+"?state=x"},{...observed,url:documentUrl+"?"},{...observed,url:documentUrl+"#"},{...observed,url:"https://host.local/cb",hostname:"host.local"},{...observed,url:"https://client.example.invalid:8443/client.json"},{...observed,deadlineMs:3001}]){
 assert.equal(pinnedMcpCimdHttpsOptions(invalid),null);
}
answers=[{address:"2606:4700:4700::1111",family:6}];assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,deps)).status,"accepted");assert.equal(observed.address,"2606:4700:4700::1111");
for(const over of [{responseUrl:"https://other.example.invalid/client.json"},{status:302},{bytes:Buffer.alloc(5121)}]){
 response=snap(over);assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,deps)).status,"invalid");
}
response=snap({bytes:Buffer.from(JSON.stringify({...metadata,client_id:"https://other.example.invalid/client.json"}))});
assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,deps)).status,"identity_mismatch");
response=null;assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,deps)).status,"unavailable");
const b=requests;
assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,{...deps,lookup:async()=>{throw Error("private DNS diagnostic");}})).status,"unavailable");
assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,{...deps,deadlineMs:15,lookup:()=>new Promise(()=>{})})).status,"unavailable");assert.equal(requests,b);
assert.equal((await resolvePinnedMcpCimd([policy],documentUrl,{...deps,deadlineMs:15,request:()=>new Promise(()=>{})})).status,"unavailable");
console.log("Pinned CIMD transport PASS: exact allowlist before DNS, all answers public or no connection, IP/hostname/TLS target fixed, no redirect/error fallback, bounded DNS and HTTP budget, terminal mismatch distinguished; synthetic transport only.");
