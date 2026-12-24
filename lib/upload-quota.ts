// Claude (#283): pure quota admission for Pro article image uploads, on supplied synthetic facts.
// No storage, auth, image decoding, billing, database or UI. The caller supplies the verified
// authorization, the processed (already compressed) byte size and a usage snapshot; this only
// decides and returns the next snapshot. Anything missing, invalid or stale fails closed.
// Sizes are decimal bytes (1 MB = 1,000,000). Not related to the catalog/admin uploader (#295).

export type UploadLimits = {
  // Uploads stay off until this is explicitly true.
  enabled: unknown;
  perAssetBytes: unknown;
  perAuthorBytes: unknown;
  // How old a usage snapshot may be before it is refused.
  maxUsageAgeMs: unknown;
  // How long a pending reservation holds space.
  reservationTtlMs: unknown;
};
// The approved launch safeguards. `enabled` is false: configure deliberately to turn uploads on.
export const LAUNCH_LIMITS = { enabled: false, perAssetBytes: 1_000_000, perAuthorBytes: 100_000_000, maxUsageAgeMs: 60_000, reservationTtlMs: 600_000 } as const;

export type StoredAsset = { assetId: string; bytes: number };
export type Reservation = { reservationId: string; authorId: string; assetId: string; bytes: number; chargedBytes: number; expiresAtMs: number };
export type QuotaState = {
  measuredAtMs: number;
  // Every asset retained for the author, including uploads kept after a downgrade or expiry.
  authors: { authorId: string; assets: StoredAsset[] }[];
  reservations: Reservation[];
  // Site-wide bytes still allowed before the global upload stop, excluding pending reservations.
  globalRemainingBytes: number;
};
export type Authorization = { verified: unknown; entitlement: unknown; canEditProject: unknown };
export type UploadRequest = {
  nowMs: unknown; reservationId: unknown; authorId: unknown;
  // Identifies one stored object. The same object attached to many articles is one asset.
  assetId: unknown;
  // Size of the processed, print-ready object (never the raw original).
  objectBytes: unknown;
  authorization: Authorization;
};

export type Reason =
  | "allowed" | "invalid-request" | "uploads-disabled" | "not-authorized" | "not-pro" | "too-large"
  | "stale-usage" | "author-quota" | "global-quota" | "reservation-conflict";
export type Decision = { allowed: boolean; reason: Reason; chargedBytes: number };

const count = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const positive = (value: unknown): value is number => count(value) && value > 0;
const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const deny = (reason: Reason): Decision => ({ allowed: false, reason, chargedBytes: 0 });

type Valid = { limits: { enabled: boolean; perAssetBytes: number; perAuthorBytes: number; maxUsageAgeMs: number; reservationTtlMs: number }; request: UploadRequest & { nowMs: number; reservationId: string; authorId: string; assetId: string; objectBytes: number } };

function wellFormed(state: QuotaState): boolean {
  if (!state || !count(state.measuredAtMs) || !count(state.globalRemainingBytes) || !Array.isArray(state.authors) || !Array.isArray(state.reservations)) return false;
  const authors = new Set<string>();
  for (const author of state.authors) {
    if (!author || !text(author.authorId) || authors.has(author.authorId) || !Array.isArray(author.assets)) return false;
    authors.add(author.authorId);
    const assets = new Set<string>();
    for (const asset of author.assets) {
      if (!asset || !text(asset.assetId) || assets.has(asset.assetId) || !positive(asset.bytes)) return false;
      assets.add(asset.assetId);
    }
  }
  const ids = new Set<string>();
  return state.reservations.every(r => r && text(r.reservationId) && !ids.has(r.reservationId) && ids.add(r.reservationId) && text(r.authorId) && text(r.assetId) && positive(r.bytes) && count(r.chargedBytes) && r.chargedBytes <= r.bytes && count(r.expiresAtMs));
}

function validate(limits: UploadLimits, state: QuotaState, request: UploadRequest): Valid | Decision {
  const a = request?.authorization;
  if (!limits || !request || !a || typeof a !== "object" || !wellFormed(state)) return deny("invalid-request");
  if (!positive(limits.perAssetBytes) || !positive(limits.perAuthorBytes) || limits.perAssetBytes > limits.perAuthorBytes || !positive(limits.maxUsageAgeMs) || !positive(limits.reservationTtlMs) || typeof limits.enabled !== "boolean") return deny("invalid-request");
  if (!count(request.nowMs) || !text(request.reservationId) || !text(request.authorId) || !text(request.assetId) || !positive(request.objectBytes)) return deny("invalid-request");
  if (typeof a.verified !== "boolean" || typeof a.canEditProject !== "boolean" || !text(a.entitlement)) return deny("invalid-request");
  return { limits: limits as Valid["limits"], request: request as Valid["request"] };
}

const live = (state: QuotaState, nowMs: number) => state.reservations.filter(r => r.expiresAtMs > nowMs);

// Decide whether one upload may start. Pure: nothing is reserved here.
export function admitUpload(limits: UploadLimits, state: QuotaState, request: UploadRequest): Decision {
  const checked = validate(limits, state, request);
  if (!("limits" in checked)) return checked;
  const { limits: lim, request: req } = checked;
  const a = req.authorization;
  if (!lim.enabled) return deny("uploads-disabled");
  if (a.verified !== true || a.canEditProject !== true) return deny("not-authorized");
  // Free, expired, cancelled and unknown plans all fail closed for new uploads.
  if (a.entitlement !== "pro") return deny("not-pro");
  if (req.objectBytes > lim.perAssetBytes) return deny("too-large");
  if (state.measuredAtMs > req.nowMs || req.nowMs - state.measuredAtMs > lim.maxUsageAgeMs) return deny("stale-usage");
  const author = state.authors.find(x => x.authorId === req.authorId);
  const existing = author?.assets.find(x => x.assetId === req.assetId);
  // The same stored object is counted once, however many articles use it. A size change is not a reuse.
  if (existing && existing.bytes !== req.objectBytes) return deny("invalid-request");
  const chargedBytes = existing ? 0 : req.objectBytes;
  const pending = live(state, req.nowMs);
  const duplicate = pending.find(r => r.reservationId === req.reservationId);
  if (duplicate) {
    // Retrying the same reservation is idempotent; reusing its id for anything else is a conflict.
    return duplicate.authorId === req.authorId && duplicate.assetId === req.assetId && duplicate.bytes === req.objectBytes
      ? { allowed: true, reason: "allowed", chargedBytes: duplicate.chargedBytes } : deny("reservation-conflict");
  }
  const authorTotal = (author?.assets.reduce((sum, x) => sum + x.bytes, 0) ?? 0) + pending.filter(r => r.authorId === req.authorId).reduce((sum, r) => sum + r.chargedBytes, 0);
  if (authorTotal + chargedBytes > lim.perAuthorBytes) return deny("author-quota");
  if (pending.reduce((sum, r) => sum + r.chargedBytes, 0) + chargedBytes > state.globalRemainingBytes) return deny("global-quota");
  return { allowed: true, reason: "allowed", chargedBytes };
}

// Admit and hold the space in the returned snapshot, so concurrent requests cannot both fit.
export function reserveUpload(limits: UploadLimits, state: QuotaState, request: UploadRequest): { decision: Decision; state: QuotaState } {
  const decision = admitUpload(limits, state, request);
  const req = request as Valid["request"];
  if (!decision.allowed || live(state, req.nowMs).some(r => r.reservationId === req.reservationId)) return { decision, state };
  const reservation: Reservation = { reservationId: req.reservationId, authorId: req.authorId, assetId: req.assetId, bytes: req.objectBytes, chargedBytes: decision.chargedBytes, expiresAtMs: req.nowMs + (limits.reservationTtlMs as number) };
  // Stale expired holds are dropped when a new one is written.
  return { decision, state: { ...state, reservations: [...live(state, req.nowMs), reservation] } };
}

// The object was stored: its bytes become the author's, once, and the hold disappears.
export function commitReservation(state: QuotaState, reservationId: string): { committed: boolean; state: QuotaState } {
  const held = wellFormed(state) ? state.reservations.find(r => r.reservationId === reservationId) : undefined;
  if (!held) return { committed: false, state };
  const reservations = state.reservations.filter(r => r !== held);
  const author = state.authors.find(x => x.authorId === held.authorId);
  const stored = author?.assets.some(x => x.assetId === held.assetId) ?? false;
  if (stored) return { committed: true, state: { ...state, reservations } };
  const asset = { assetId: held.assetId, bytes: held.bytes };
  const authors = author ? state.authors.map(x => x === author ? { ...x, assets: [...x.assets, asset] } : x) : [...state.authors, { authorId: held.authorId, assets: [asset] }];
  return { committed: true, state: { ...state, authors, reservations, globalRemainingBytes: Math.max(0, state.globalRemainingBytes - held.bytes) } };
}

// A failed upload gives its space back and adds nothing to usage.
export function releaseReservation(state: QuotaState, reservationId: string): QuotaState {
  return wellFormed(state) ? { ...state, reservations: state.reservations.filter(r => r.reservationId !== reservationId) } : state;
}

export function expireReservations(state: QuotaState, nowMs: number): QuotaState {
  return wellFormed(state) && count(nowMs) ? { ...state, reservations: live(state, nowMs) } : state;
}

// Reading and printing never depend on plan, quota or whether uploads are paused.
export function canReadStoredImage(access: { canRead: unknown }): boolean {
  return access?.canRead === true;
}
