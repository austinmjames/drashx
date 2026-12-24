import assert from "node:assert/strict";
import { confirmationEmail,confirmationResendRedirect } from "../lib/confirmation-resend";
assert.equal(confirmationEmail("  Test+tag@Example.com "),"test+tag@example.com");
for(const invalid of ["","no-at","a @example.com","a@b","a@@b.com","x".repeat(255)+"@example.com",null,{}])assert.equal(confirmationEmail(invalid),null);
const good=new URL(confirmationResendRedirect("https://www.drashx.com","/help/user-guide"));
assert.equal(good.origin,"https://www.drashx.com");assert.equal(good.pathname,"/auth/confirm");assert.equal(good.searchParams.get("next"),"/help/user-guide");
for(const bad of ["https://attacker.invalid","//attacker.invalid","/\\attacker.invalid","/\nattacker.invalid"]){const u=new URL(confirmationResendRedirect("https://www.drashx.com",bad));assert.equal(u.origin,"https://www.drashx.com");assert.equal(u.searchParams.get("next"),"/projects");}
console.log("Confirmation resend validates address and same-origin return path PASS");
