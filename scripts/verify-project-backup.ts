import assert from "node:assert/strict";
import {decodeBackupPreview,readBackupRequest,validBackupRequestId,PROJECT_BACKUP_MAX_BYTES} from "../lib/project-backup";
const sample={title:"Synthetic λόγος",sourceSlug:"backup-fixture",counts:{commentaries:3},blockers:[],exclusions:["Personal notes"]};
assert.deepEqual(decodeBackupPreview(sample),sample);
for(const bad of [null,{...sample,sourceSlug:"../other"},{...sample,counts:{commentaries:-1}},{...sample,counts:{commentaries:50001}},{...sample,counts:{commentaries:"1"}},{...sample,blockers:null}])assert.equal(decodeBackupPreview(bad),null);
assert(validBackupRequestId("19400000-0000-4000-8000-000000000001"));
assert(!validBackupRequestId("19400000-0000-1000-8000-000000000001"));
assert(!validBackupRequestId(null));
async function run(){
 const raw='{"id":9007199254740993123456789,"body":"בְּרֵאשִׁית λόγος"}';
 const bytes=new TextEncoder().encode(raw);
 const split=new ReadableStream<Uint8Array>({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
 assert.equal(await readBackupRequest(new Request("https://example.invalid",{method:"POST",body:split,duplex:"half"} as RequestInit)),raw);
 assert.equal(await readBackupRequest(new Request("https://example.invalid",{method:"POST",body:"a",headers:{"content-length":String(PROJECT_BACKUP_MAX_BYTES+1)}})),null);
 assert.equal(await readBackupRequest(new Request("https://example.invalid",{method:"POST",body:Uint8Array.of(0xff)})),null);
 assert.equal(await readBackupRequest(new Request("https://example.invalid",{method:"POST",body:"   "})),null);
 const over=new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(PROJECT_BACKUP_MAX_BYTES));c.enqueue(Uint8Array.of(32));c.close();}});
 assert.equal(await readBackupRequest(new Request("https://example.invalid",{method:"POST",body:over,duplex:"half"} as RequestInit)),null);
 console.log("Project backup boundary: strict preview, intact bigint/Unicode bytes, malformed UTF-8, missing/oversize body and retry ID PASS");
}
run();
