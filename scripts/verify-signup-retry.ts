import assert from "node:assert/strict";
import { signupFailure, signupNextPath, signupResultFromQuery } from "../lib/signup-retry";

assert.deepEqual(signupFailure({ status: 429, code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 58 seconds." }), { kind: "cooldown", seconds: 58 });
assert.deepEqual(signupFailure({ status: 429, message: "you can only request this after 1 second." }), { kind: "cooldown", seconds: 1 });
assert.deepEqual(signupFailure({ status: 429, code: "over_email_send_rate_limit", message: "email rate limit exceeded" }), { kind: "throttle" });
assert.deepEqual(signupFailure({ status: 429, code: "over_request_rate_limit", message: "you can only request this after 58 seconds" }), { kind: "throttle" });
assert.deepEqual(signupFailure({ status: 429, message: "you can only request this after 9999 seconds" }), { kind: "throttle" });
assert.deepEqual(signupFailure({ status: 500, message: "Error sending confirmation email" }), { kind: "delivery" });
assert.deepEqual(signupFailure({ status: 500, message: "smtp://user:secret@example.test" }), { kind: "unavailable" });
assert.deepEqual(signupFailure({ status: 400, code: "weak_password" }), { kind: "invalid" });
assert.deepEqual(signupResultFromQuery("provider internals"), { kind: "unavailable" });
assert.equal(signupNextPath("/projects/new?book=genesis&chapter=2"), "/projects/new?book=genesis&chapter=2");
assert.equal(signupNextPath("https://example.test/"), "/projects");
console.log("Signup retry, throttling, delivery and error privacy checks passed.");
