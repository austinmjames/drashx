import assert from "node:assert/strict";
import {safeReason,transportCode} from "./staging-qa-reason.mjs";
const secret="Bearer eyJsecret https://staging.example/private?token=abc";
const caught=run=>{try{run();}catch(error){return error;}};
assert.equal(safeReason(caught(()=>assert.equal(secret,2,"the reader lacks Yeshua"))),"the reader lacks Yeshua");
assert(!safeReason(caught(()=>assert.equal(secret,"x"))).includes("secret"));
for(const [text,want] of [[`page.goto: net::ERR_ABORTED at ${secret}`,"net::ERR_ABORTED"],[`route.fetch: read ECONNRESET ${secret}`,"ECONNRESET"],[`locator.click: Timeout 16000ms exceeded. ${secret}`,"timed out"],[`strict mode violation ${secret}`,"more than one matching control"],[secret,"unknown reason"]])assert.equal(safeReason(new Error(text)),want);
assert.equal(transportCode(undefined),"unknown reason");
console.log("Staging failure reasons: own words and known codes only PASS");
