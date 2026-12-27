import assert from "node:assert/strict";
import { browserSecurityHeaders } from "../lib/security-headers.mjs";
const toMap = env => Object.fromEntries(browserSecurityHeaders(env).map(h => [h.key,h.value]));
const prod = toMap({NODE_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://project.supabase.co/"});
const csp = prod["Content-Security-Policy-Report-Only"];
assert.equal(prod["Content-Security-Policy"],undefined,"never enforce the experimental CSP");
assert.equal(prod["X-Frame-Options"],"DENY");
assert.equal(prod["X-Content-Type-Options"],"nosniff");
assert.equal(prod["Referrer-Policy"],"strict-origin-when-cross-origin");
assert.equal(prod["Permissions-Policy"],"camera=(), microphone=(), geolocation=(), payment=(), usb=()");
assert.match(csp,/connect-src 'self' https:\/\/project\.supabase\.co wss:\/\/project\.supabase\.co/);
assert.match(csp,/frame-src 'self' blob:/);
assert.match(csp,/form-action 'self'/);
assert.doesNotMatch(csp,/unsafe-eval|report-uri|report-to|\*/);
assert.match(toMap({NODE_ENV:"development",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:9876"})["Content-Security-Policy-Report-Only"],/connect-src 'self' http:\/\/127\.0\.0\.1:9876 ws:\/\/127\.0\.0\.1:9876/);
for(const invalid of ["https://user:secret@example.test","https://a.test/other","https://a.test/?bad=1","https://a.test/#x","http://other.test","javascript:alert(1)","https://x.test; script-src *","https://x.test/\r\nX-Injected: true"]){
 const p=toMap({NODE_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:invalid})["Content-Security-Policy-Report-Only"];
 assert.match(p,/connect-src 'self' https:\/\/www\.googletagmanager\.com/);
 assert.doesNotMatch(p,/secret|X-Injected|script-src \*/);
}
console.log("Security headers: report-only, explicit safe origins, blob PDF preview, no external reporting, anti-framing and MIME policy verified.");
