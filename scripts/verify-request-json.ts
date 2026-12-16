import assert from "node:assert/strict";
import { isJsonRequest, readSmallJson, RequestBodyTooLarge } from "../lib/request-json";

async function main() {
  const url = "http://localhost";
  const body = JSON.stringify({phrase:"בְּרֵאשִׁית"});
  const allowed = new Request(url,{method:"POST",headers:{"Content-Type":"application/json; charset=utf-8"},body});
  assert(isJsonRequest(allowed));
  assert.deepEqual(await readSmallJson(allowed,Buffer.byteLength(body)),{phrase:"בְּרֵאשִׁית"});
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {controller.enqueue(new TextEncoder().encode('{"x":"a"}'));},
    cancel() {cancelled = true;},
  });
  const fixture = new Request(url,{method:"POST",body:stream,duplex:"half"} as RequestInit);
  await assert.rejects(readSmallJson(fixture,8), RequestBodyTooLarge);
  assert(cancelled);
  const bounded = new Request(url,{method:"POST",headers:{"Content-Length":"9"},body:'{"x":"a"}'});
  await assert.rejects(readSmallJson(bounded,8), RequestBodyTooLarge);
  assert.equal(bounded.bodyUsed,false);
  assert.equal(isJsonRequest(new Request(url,{headers:{"Content-Type":"application/json-other"}})),false);
  await assert.rejects(readSmallJson(new Request(url,{method:"POST",body:"{"}),8), SyntaxError);
  console.log("JSON byte limits, source cancellation, Unicode and MIME checks passed.");
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
