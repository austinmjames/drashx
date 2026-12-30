/** AUS-292: browser-only guest writing. No network, cookies, account creation,
 * analytics, or URL serialization. Auth/project checks belong to the import RPC.
 * The UI must only reveal contents after a guest opens the draft or an authenticated
 * user explicitly elects to inspect browser drafts on this device. */
export const guestDraftPrefix = 'drashx:guest-reader-draft:v1:';
const seenKey = 'drashx:guest-reader-first-save:v1';
export const guestDraftLimits = { count: 100, title: 160, body: 20000, bytes: 500000 } as const;
export type GuestPassage = { book: string; chapter: number; verse: number; end: number };
export type GuestDraftInput = { passage: GuestPassage; kind: 'commentary' | 'note'; title: string; body: string };
export type GuestImportClaim = { accountId: string; projectId: number };
export type GuestDraft = GuestDraftInput & { id: string; revision: number; updatedAt: number; claim: GuestImportClaim | null };
export type GuestDraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'length' | 'key'>;
type Failure = { ok: false; reason: 'unavailable' | 'invalid' | 'limit' | 'conflict' | 'corrupt' | 'claimed' };
type Result<T> = { ok: true; value: T } | Failure;
const fail = (reason: Failure['reason']): Failure => ({ ok: false, reason });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const rec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const positive = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= max;
const within = (v: unknown, n: number): v is string => typeof v === 'string' && v.length <= n * 2 && !v.includes('\0') && [...v].length <= n;
const bytes = (v: string) => new TextEncoder().encode(v).byteLength;
const key = (draftId: string) => guestDraftPrefix + draftId;
const equal = (a: GuestDraft, b: GuestDraft) => JSON.stringify(a) === JSON.stringify(b);

export function decodeGuestPassage(v: unknown): GuestPassage | null {
  // Stored from the reader's canonical selection, NOT a typed reference parser.
  // The server must still validate actual catalog chapter and verse existence.
  if (!rec(v) || typeof v.book !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.book) || v.book.length > 64 ||
    !positive(v.chapter, 9999) || !positive(v.verse, 9999) || !positive(v.end, 9999) || v.end < v.verse) return null;
  return { book: v.book, chapter: v.chapter, verse: v.verse, end: v.end };
}
function decodeInput(v: unknown): GuestDraftInput | null {
  if (!rec(v) || (v.kind !== 'commentary' && v.kind !== 'note') || !within(v.title, guestDraftLimits.title) ||
    !within(v.body, guestDraftLimits.body) || !v.body.trim()) return null;
  const passage = decodeGuestPassage(v.passage);
  return passage ? { passage, kind: v.kind, title: v.title, body: v.body } : null;
}
function decodeClaim(v: unknown): GuestImportClaim | null {
  return rec(v) && id(v.accountId) && positive(v.projectId) ? { accountId: v.accountId, projectId: v.projectId } : null;
}
export function decodeGuestDraft(v: unknown): GuestDraft | null {
  if (!rec(v) || !id(v.id) || !positive(v.revision) || !positive(v.updatedAt)) return null;
  const input = decodeInput(v), claim = decodeClaim(v.claim);
  if (!input || (v.claim !== null && !claim)) return null;
  return { ...input, id: v.id, revision: v.revision, updatedAt: v.updatedAt, claim };
}
export function guestDraftStorage(): GuestDraftStorage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

/** Count/size bounded, never silently wipes undecodable or future-version data. */
export function listGuestDrafts(storage: GuestDraftStorage | null): Result<GuestDraft[]> {
  if (!storage) return fail('unavailable');
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => !!k?.startsWith(guestDraftPrefix));
    if (keys.length > guestDraftLimits.count) return fail('limit');
    let total = 0;
    const rows: GuestDraft[] = [];
    for (const k of keys) {
      const raw = storage.getItem(k);
      if (raw === null) continue; // another tab removed it
      if (raw.length > guestDraftLimits.bytes || (total += bytes(raw)) > guestDraftLimits.bytes) return fail('limit');
      let value: unknown;
      try { value = JSON.parse(raw); } catch { return fail('corrupt'); }
      const draft = decodeGuestDraft(value);
      if (!draft || k !== key(draft.id)) return fail('corrupt');
      rows.push(draft);
    }
    return ok(rows.sort((a, b) => a.updatedAt - b.updatedAt || a.id.localeCompare(b.id)));
  } catch { return fail('unavailable'); }
}

/** A new note needs a fresh UUID. Edits require the exact earlier snapshot, and
 * never overwrite an in-flight import. Separate keys avoid different-note loss
 * across tabs; the caller should re-read on the storage event. */
export function saveGuestDraft(storage: GuestDraftStorage | null, input: GuestDraftInput, previous: GuestDraft | null,
  now = Date.now(), makeId = () => crypto.randomUUID()): Result<{ draft: GuestDraft; firstSave: boolean }> {
  const parsed = decodeInput(input);
  if (!parsed || !positive(now)) return fail('invalid');
  if (!storage) return fail('unavailable');
  const list = listGuestDrafts(storage);
  if (!list.ok) return list;
  let draftId: string;
  try { draftId = previous ? previous.id : makeId(); } catch { return fail('unavailable'); }
  if (!id(draftId) || (previous && !decodeGuestDraft(previous))) return fail('invalid');
  const found = list.value.find(row => row.id === draftId);
  if (previous ? (!found || !equal(found, previous)) : !!found) return fail('conflict');
  if (found?.claim) return fail('claimed');
  const draft: GuestDraft = { ...parsed, id: draftId, revision: (found?.revision ?? 0) + 1, updatedAt: now, claim: null };
  if (!decodeGuestDraft(draft)) return fail('invalid');
  const raw = JSON.stringify(draft);
  if ((!found && list.value.length >= guestDraftLimits.count) || bytes(raw) + list.value.filter(row => row.id !== draftId).reduce((n, row) => n + bytes(JSON.stringify(row)), 0) > guestDraftLimits.bytes) return fail('limit');
  try {
    let firstSave = !list.value.length && storage.getItem(seenKey) !== '1';
    const current = storage.getItem(key(draftId));
    if (found ? current === null || !equal(decodeGuestDraft(JSON.parse(current))!, found) : current !== null) return fail('conflict');
    storage.setItem(key(draftId), raw);
    // Marker failure must not misreport a successful note save as lost.
    try { storage.setItem(seenKey, '1'); } catch { firstSave = false; }
    return ok({ draft, firstSave });
  } catch { return fail('unavailable'); }
}

/** Reserve the immutable snapshot BEFORE sending to a real authenticated RPC.
 * A failed response is ambiguous; retain the claim and retry only to the same
 * authenticated account/project, or explicitly discard. Never auto-retarget. */
export function claimGuestDraft(storage: GuestDraftStorage | null, expected: GuestDraft, destination: GuestImportClaim): Result<GuestDraft> {
  const target = decodeClaim(destination);
  if (!target || !decodeGuestDraft(expected)) return fail('invalid');
  if (!storage) return fail('unavailable');
  const list = listGuestDrafts(storage);
  if (!list.ok) return list;
  const row = list.value.find(item => item.id === expected.id);
  if (!row || !equal(row, expected)) return fail('conflict');
  if (row.claim) return row.claim.accountId === target.accountId && row.claim.projectId === target.projectId ? ok(row) : fail('claimed');
  const claimed = { ...row, claim: target };
  const raw = JSON.stringify(claimed);
  if (bytes(raw) + list.value.filter(item => item.id !== row.id).reduce((n, item) => n + bytes(JSON.stringify(item)), 0) > guestDraftLimits.bytes) return fail('limit');
  try {
    const current = storage.getItem(key(row.id));
    if (current === null || !equal(decodeGuestDraft(JSON.parse(current))!, row)) return fail('conflict');
    storage.setItem(key(row.id), raw);
    return ok(claimed);
  } catch { return fail('unavailable'); }
}

/** Only a trusted successful RPC receipt for this exact claimed revision may
 * clear it. Browser input/receipt validation is not server authorization. */
export type GuestImportReceipt = { id: string; revision: number; accountId: string; projectId: number; kind: GuestDraft['kind']; status: 'committed' };
export function decodeGuestImportReceipt(expected: GuestDraft, receipt: unknown): GuestImportReceipt | null {
  if (!decodeGuestDraft(expected) || !expected.claim || !rec(receipt) || receipt.status !== 'committed' || receipt.id !== expected.id ||
    receipt.revision !== expected.revision || receipt.kind !== expected.kind || receipt.accountId !== expected.claim.accountId || receipt.projectId !== expected.claim.projectId) return null;
  return { id: expected.id, revision: expected.revision, accountId: expected.claim.accountId, projectId: expected.claim.projectId, kind: expected.kind, status: 'committed' };
}
export function finishGuestImport(storage: GuestDraftStorage | null, expected: GuestDraft, receipt: unknown): Result<boolean> {
  if (!decodeGuestImportReceipt(expected, receipt)) return fail('invalid');
  return discardGuestDraft(storage, expected);
}
/** Explicit user discard (never called from dismiss/skip/signup/signout). */
export function discardGuestDraft(storage: GuestDraftStorage | null, expected: GuestDraft): Result<boolean> {
  if (!decodeGuestDraft(expected)) return fail('invalid');
  if (!storage) return fail('unavailable');
  try {
    const raw = storage.getItem(key(expected.id));
    if (raw === null) return ok(false);
    const row = decodeGuestDraft(JSON.parse(raw));
    if (!row || !equal(row, expected)) return fail('conflict');
    storage.removeItem(key(expected.id));
    return ok(true);
  } catch { return fail('unavailable'); }
}

/** UI integration: wrap *all* local mutations with this origin-scoped lock when
 * available. Require a real lock before a new import claim; if unavailable,
 * keep/copy the local drafts rather than risking two accounts importing them.
 * Do not hold the lock across a network request: claim, release, RPC, lock,
 * receipt cleanup. The same immutable claim permits safe retries. */
export async function withGuestDraftLock<T>(operation: () => Result<T>, requireLock = false): Promise<Result<T>> {
  try {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks) return await locks.request('drashx:guest-reader-drafts:v1', { mode: 'exclusive' }, operation);
    return requireLock ? fail('unavailable') : operation();
  } catch { return fail('unavailable'); }
}

/** Only send data after a matching explicit claim and verified signed-in actor.
 * Do not send account IDs as authorization parameters or use a service client. */
export function guestImportRpcParams(draft: GuestDraft, actorId: string, projectId: number) {
  const row = decodeGuestDraft(draft);
  if (!row?.claim || row.claim.accountId !== actorId || row.claim.projectId !== projectId) return null;
  return { p_project: projectId, p_id: row.id, p_revision: row.revision, p_kind: row.kind, p_book: row.passage.book,
    p_chapter: row.passage.chapter, p_verse: row.passage.verse, p_end: row.passage.end, p_title: row.title, p_body: row.body };
}

/** Only wire behind a separate explicit "Discard all browser drafts" confirmation.
 * Useful when a damaged/over-limit store cannot be decoded. Never touch other
 * localStorage keys or newer schema versions; retain the first-save marker. */
export function discardAllGuestDrafts(storage: GuestDraftStorage | null): Result<number> {
  if (!storage) return fail('unavailable');
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => !!k?.startsWith(guestDraftPrefix));
    for (const k of keys) storage.removeItem(k);
    return ok(keys.length);
  } catch { return fail('unavailable'); }
}
