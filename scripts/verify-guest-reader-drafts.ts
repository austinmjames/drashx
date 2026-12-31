import assert from 'node:assert/strict';
import { claimGuestDraft, guestImportRpcParams, discardGuestDraft, discardAllGuestDrafts, finishGuestImport, guestDraftPrefix, guestDraftLimits, listGuestDrafts, saveGuestDraft, type GuestDraftStorage, type GuestDraftInput } from '../lib/guest-reader-drafts';
class Local implements GuestDraftStorage {
  rows = new Map<string, string>();
  blocked = false;
  failWrite = false;
  get length() { if (this.blocked) throw Error('denied'); return this.rows.size; }
  key(n: number) { return [...this.rows.keys()][n] ?? null; }
  getItem(k: string) { if (this.blocked) throw Error('denied'); return this.rows.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.failWrite) throw Error('quota'); this.rows.set(k, v); }
  removeItem(k: string) { this.rows.delete(k); }
}
const store = new Local();
const input: GuestDraftInput = { passage: { book: 'genesis', chapter: 1, verse: 1, end: 3 }, kind: 'commentary', title: 'Creation', body: 'בְּרֵאשִׁית\nἘν ἀρχῇ <script> is literal text.' };
const accountId = '00000000-0000-4000-8000-000000000001';
const destination = { accountId, projectId: 1 };
const first = saveGuestDraft(store, input, null, 1);
assert(first.ok && first.value.firstSave);
const second = saveGuestDraft(store, { ...input, kind: 'note' }, null, 2);
assert(second.ok && !second.value.firstSave);
const read = listGuestDrafts(store);
assert(read.ok && read.value.length === 2 && read.value[0].body === input.body);
const changed = saveGuestDraft(store, { ...input, body: 'Revised note' }, first.value.draft, 3);
assert(changed.ok && changed.value.draft.id === first.value.draft.id && changed.value.draft.revision === 2);
assert.deepEqual(saveGuestDraft(store, input, first.value.draft, 4), {ok:false,reason:'conflict'});
assert.deepEqual(saveGuestDraft(store, { ...input, body: ' ' }, null), {ok:false,reason:'invalid'});
assert.deepEqual(saveGuestDraft(store, { ...input, passage: {...input.passage,end:0} }, null), {ok:false,reason:'invalid'});
assert.deepEqual(saveGuestDraft(store, { ...input, body: 'x'.repeat(guestDraftLimits.body+1) }, null), {ok:false,reason:'invalid'});
store.failWrite = true;
assert.deepEqual(saveGuestDraft(store, input, null), {ok:false,reason:'unavailable'});
assert.deepEqual(listGuestDrafts(store), {ok:true,value:[second.value.draft,changed.value.draft]});
store.failWrite = false;
const claimed = claimGuestDraft(store, changed.value.draft, destination);
assert(claimed.ok && claimed.value.claim?.accountId === accountId);
assert.equal(guestImportRpcParams(changed.value.draft, accountId, 1), null);
assert.equal(guestImportRpcParams(claimed.value, accountId, 2), null);
assert.equal(guestImportRpcParams(claimed.value, '00000000-0000-4000-8000-000000000002', 1), null);
assert.deepEqual(guestImportRpcParams(claimed.value, accountId, 1), {p_project:1,p_id:claimed.value.id,p_revision:2,p_kind:'commentary',p_book:'genesis',p_chapter:1,p_verse:1,p_end:3,p_title:'Creation',p_body:'Revised note'});
assert.deepEqual(claimGuestDraft(store, claimed.value, destination), claimed);
assert.deepEqual(claimGuestDraft(store, claimed.value, {...destination,projectId:2}), {ok:false,reason:'claimed'});
assert.deepEqual(saveGuestDraft(store, input, claimed.value), {ok:false,reason:'claimed'});
const receipt = { id: claimed.value.id, revision: claimed.value.revision, kind: 'commentary', ...destination, status: 'committed' };
assert.deepEqual(finishGuestImport(store, claimed.value, {...receipt,revision:1}), {ok:false,reason:'invalid'});
assert.deepEqual(finishGuestImport(store, claimed.value, {...receipt,accountId:'00000000-0000-4000-8000-000000000002'}), {ok:false,reason:'invalid'});
assert.deepEqual(finishGuestImport(store, claimed.value, {...receipt,status:'unknown'}), {ok:false,reason:'invalid'});
assert.deepEqual(finishGuestImport(store, claimed.value, receipt), {ok:true,value:true});
assert.deepEqual(finishGuestImport(store, claimed.value, receipt), {ok:true,value:false});
assert.deepEqual(listGuestDrafts(store), {ok:true,value:[second.value.draft]});
assert.deepEqual(discardGuestDraft(store, second.value.draft), {ok:true,value:true});
const next = saveGuestDraft(store, input, null);
assert(next.ok && !next.value.firstSave);
store.rows.set(guestDraftPrefix+'bad', '{not-json');
assert.deepEqual(listGuestDrafts(store), {ok:false,reason:'corrupt'});
assert(store.rows.has(guestDraftPrefix+'bad'));
store.rows.set('drashx:guest-reader-draft:v2:untouched', 'new version');
store.rows.set('unrelated', 'untouched');
assert.deepEqual(discardAllGuestDrafts(store),{ok:true,value:2});
assert.equal(store.rows.get('drashx:guest-reader-draft:v2:untouched'),'new version');
assert.equal(store.rows.get('unrelated'),'untouched');
store.blocked = true;
assert.deepEqual(listGuestDrafts(store), {ok:false,reason:'unavailable'});
assert.deepEqual(saveGuestDraft(null, input, null), {ok:false,reason:'unavailable'});
const full = new Local();
for (let i=0;i<guestDraftLimits.count;i++) assert(saveGuestDraft(full, input, null).ok);
assert.deepEqual(saveGuestDraft(full, input, null), {ok:false,reason:'limit'});
const bytesFull = new Local();
let stop = false;
for (let i=0;i<guestDraftLimits.count;i++) {
  const row = saveGuestDraft(bytesFull, {...input,body:'א'.repeat(guestDraftLimits.body)}, null);
  if (!row.ok) { assert.equal(row.reason,'limit'); stop=true; break; }
}
assert(stop);
console.log('Guest drafts: multilingual, first-save, retry, claim, receipt, quota, conflict, capacity and corruption checks pass.');
