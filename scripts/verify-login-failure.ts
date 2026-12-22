import assert from "node:assert/strict";
import {loginFailure} from "../lib/login-feedback";
for(const status of [0,429,500,502,503,504])assert.equal(loginFailure({status}),"unavailable");
assert.equal(loginFailure({name:"AuthRetryableFetchError"}),"unavailable");
assert.equal(loginFailure(null),"unavailable");
for(const status of [400,401,403,404,422])assert.equal(loginFailure({status}),"credentials");
console.log("Login feedback keeps account-specific failures generic and distinguishes provider interruptions.");
