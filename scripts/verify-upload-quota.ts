// Claude (#283): synthetic checks for the pure Pro upload quota admission helper.
import {
  LAUNCH_LIMITS, admitUpload, canReadStoredImage, commitReservation, expireReservations, releaseReservation, reserveUpload,
  type QuotaState, type UploadLimits, type UploadRequest,
} from "../lib/upload-quota";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const MB = 1_000_000;
const limits: UploadLimits = { ...LAUNCH_LIMITS, enabled: true };
const NOW = 1_000_000;
const state = (patch: Partial<QuotaState> = {}): QuotaState => ({ measuredAtMs: NOW - 1000, authors: [], reservations: [], globalRemainingBytes: 500 * MB, ...patch });
const pro = { verified: true, entitlement: "pro", canEditProject: true };
const req = (patch: Partial<UploadRequest> = {}): UploadRequest => ({ nowMs: NOW, reservationId: "r1", authorId: "au1", assetId: "as1", objectBytes: 400_000, authorization: pro, ...patch });
const used = (bytes: number, authorId = "au1") => ({ authors: [{ authorId, assets: [{ assetId: "old", bytes }] }] });
const why = (l: UploadLimits, s: QuotaState, r: UploadRequest) => admitUpload(l, s, r).reason;

// Launch defaults are the approved decimal numbers and ship disabled.
assert(LAUNCH_LIMITS.perAssetBytes === 1_000_000 && LAUNCH_LIMITS.perAuthorBytes === 100_000_000 && LAUNCH_LIMITS.enabled === false, "launch safeguards");
assert(why(LAUNCH_LIMITS, state(), req()) === "uploads-disabled", "uploads are off until configured");
assert(admitUpload(limits, state(), req()).allowed, "a normal Pro upload is admitted");

// Exact boundaries.
assert(why(limits, state(), req({ objectBytes: 1_000_000 })) === "allowed", "exactly 1,000,000 bytes is allowed");
assert(why(limits, state(), req({ objectBytes: 1_000_001 })) === "too-large", "one byte over the asset cap is refused");
assert(why(limits, state(used(99_000_000)), req({ objectBytes: 1_000_000 })) === "allowed", "ending exactly at 100,000,000 is allowed");
assert(why(limits, state(used(99_000_001)), req({ objectBytes: 1_000_000 })) === "author-quota", "one byte over the author cap is refused");
assert(why(limits, state(used(100_000_000)), req({ objectBytes: 1 })) === "author-quota", "a full author cannot add a byte");
assert(why(limits, state({ globalRemainingBytes: 400_000 }), req()) === "allowed", "exactly the global remainder fits");
assert(why(limits, state({ globalRemainingBytes: 399_999 }), req()) === "global-quota", "one byte over the global stop is refused");
assert(why(limits, state({ globalRemainingBytes: 0 }), req()) === "global-quota", "global stop at zero");
assert(why(limits, state({ measuredAtMs: NOW - 60_000 }), req()) === "allowed" && why(limits, state({ measuredAtMs: NOW - 60_001 }), req()) === "stale-usage", "usage is stale just past the max age");
assert(why(limits, state({ measuredAtMs: NOW + 1 }), req()) === "stale-usage", "a snapshot from the future is refused");

// Authorization and plan: downgrade blocks writes, never reads.
for (const [authorization, expected] of [
  [{ ...pro, verified: false }, "not-authorized"], [{ ...pro, canEditProject: false }, "not-authorized"],
  [{ ...pro, entitlement: "free" }, "not-pro"], [{ ...pro, entitlement: "expired" }, "not-pro"], [{ ...pro, entitlement: "PRO" }, "not-pro"], [{ ...pro, entitlement: "unknown" }, "not-pro"],
] as const) assert(why(limits, state(), req({ authorization })) === expected, `authorization ${JSON.stringify(authorization)}`);
assert(canReadStoredImage({ canRead: true }) && !canReadStoredImage({ canRead: false }) && !canReadStoredImage({ canRead: "yes" }) && !canReadStoredImage(undefined as never), "reads depend only on read access");
assert(why({ ...limits, enabled: false }, state(), req({ authorization: { ...pro, entitlement: "free" } })) === "uploads-disabled", "the global pause reports itself first");
assert(canReadStoredImage({ canRead: true }), "reads stay available while uploads are paused or the plan is free");
// Retained uploads of a downgraded author still count.
assert(why(limits, state(used(99_800_000)), req()) === "author-quota", "retained uploads count toward the cap after a downgrade");

// One stored object is counted once.
const shared = state({ authors: [{ authorId: "au1", assets: [{ assetId: "as1", bytes: 400_000 }, { assetId: "old", bytes: 99_600_000 }] }] });
const reuse = admitUpload(limits, shared, req());
assert(reuse.allowed && reuse.chargedBytes === 0, "attaching an already stored asset adds nothing even at the cap");
assert(why(limits, shared, req({ assetId: "as2" })) === "author-quota", "a different asset at the cap is refused");
assert(why(limits, shared, req({ objectBytes: 400_001 })) === "invalid-request", "a stored asset id with a different size is not a reuse");
assert(why(limits, state({ ...used(10_000), globalRemainingBytes: 0 }), req({ assetId: "old", objectBytes: 10_000 })) === "allowed", "reuse needs no global space");
assert(why(limits, shared, req({ authorId: "au2", assetId: "as1" })) === "allowed" && admitUpload(limits, shared, req({ authorId: "au2" })).chargedBytes === 400_000, "another author's copy is their own charge");

// Concurrent reservations: the second request sees the first.
const lowGlobal = state({ globalRemainingBytes: 700_000 });
const first = reserveUpload(limits, lowGlobal, req({ reservationId: "a", assetId: "x", objectBytes: 400_000 }));
const second = reserveUpload(limits, first.state, req({ reservationId: "b", authorId: "au2", assetId: "y", objectBytes: 400_000 }));
assert(first.decision.allowed && !second.decision.allowed && second.decision.reason === "global-quota", "two concurrent uploads cannot both fit the global space");
assert(second.state === first.state, "a refused reservation changes nothing");
const authorRace = reserveUpload(limits, reserveUpload(limits, state(used(99_000_000)), req({ reservationId: "a", assetId: "x", objectBytes: 600_000 })).state, req({ reservationId: "b", assetId: "y", objectBytes: 600_000 }));
assert(authorRace.decision.reason === "author-quota", "pending reservations count against the author cap");
const sameAsset = reserveUpload(limits, reserveUpload(limits, state(), req({ reservationId: "a" })).state, req({ reservationId: "b" }));
assert(sameAsset.decision.allowed && sameAsset.decision.chargedBytes === 400_000, "two pending holds on one new asset are both charged (safe side)");
const afterBoth = commitReservation(commitReservation(sameAsset.state, "a").state, "b").state;
assert(afterBoth.authors[0].assets.length === 1 && afterBoth.globalRemainingBytes === 500 * MB - 400_000 && !afterBoth.reservations.length, "committing both stores the asset once with no double count");
const idem = reserveUpload(limits, first.state, req({ reservationId: "a", assetId: "x", objectBytes: 400_000 }));
assert(idem.decision.allowed && idem.state === first.state && idem.state.reservations.length === 1, "retrying a reservation is idempotent");
assert(reserveUpload(limits, first.state, req({ reservationId: "a", assetId: "other", objectBytes: 400_000 })).decision.reason === "reservation-conflict", "reusing a reservation id for another upload conflicts");

// Commit, release, expiry reconcile without double counting.
const committed = commitReservation(first.state, "a");
assert(committed.committed && committed.state.authors[0].assets[0].assetId === "x" && committed.state.globalRemainingBytes === 300_000 && !committed.state.reservations.length, "commit moves the hold into usage and the global total");
assert(commitReservation(committed.state, "a").committed === false && commitReservation(committed.state, "a").state === committed.state, "a second commit is a no-op");
assert(releaseReservation(first.state, "a").reservations.length === 0 && releaseReservation(first.state, "a").globalRemainingBytes === 700_000, "a failed upload gives the space back");
assert(releaseReservation(first.state, "nope") .reservations.length === 1, "releasing an unknown id changes nothing");
assert(expireReservations(first.state, first.state.reservations[0].expiresAtMs).reservations.length === 0 && expireReservations(first.state, first.state.reservations[0].expiresAtMs - 1).reservations.length === 1, "holds expire at their deadline");
assert(why(limits, first.state, req({ reservationId: "c", authorId: "au2", assetId: "z", nowMs: first.state.reservations[0].expiresAtMs, objectBytes: 700_000 })) === "stale-usage", "far-future requests need a fresh snapshot");
const lateState = { ...first.state, measuredAtMs: first.state.reservations[0].expiresAtMs - 10 };
assert(why(limits, lateState, req({ reservationId: "c", authorId: "au2", assetId: "z", nowMs: first.state.reservations[0].expiresAtMs, objectBytes: 700_000 })) === "allowed", "an expired hold no longer blocks admission");
const originalReservations = first.state.reservations.length;
reserveUpload(limits, first.state, req({ reservationId: "q", assetId: "q" }));
assert(first.state.reservations.length === originalReservations, "reserve does not mutate the input snapshot");
const committedExisting = commitReservation(reserveUpload(limits, shared, req({ reservationId: "n" })).state, "n").state;
assert(committedExisting.globalRemainingBytes === shared.globalRemainingBytes && committedExisting.authors[0].assets.length === 2, "committing a reuse adds no bytes");

// Fail closed on bad input; never throws.
const badLimits: unknown[] = [undefined, null, {}, { ...limits, enabled: "true" }, { ...limits, perAssetBytes: 0 }, { ...limits, perAssetBytes: 1.5 }, { ...limits, perAuthorBytes: 999_999 }, { ...limits, perAuthorBytes: Infinity }, { ...limits, maxUsageAgeMs: -1 }, { ...limits, reservationTtlMs: "10" }];
for (const bad of badLimits) assert(why(bad as never, state(), req()) === "invalid-request", `limits ${JSON.stringify(bad)}`);
const badState: unknown[] = [undefined, null, state({ measuredAtMs: NaN }), state({ globalRemainingBytes: -1 }), state({ globalRemainingBytes: 1.5 }), { ...state(), authors: "x" }, state({ authors: [{ authorId: "", assets: [] }] }),
  state({ authors: [{ authorId: "a", assets: [] }, { authorId: "a", assets: [] }] }), state({ authors: [{ authorId: "a", assets: [{ assetId: "x", bytes: 0 }] }] }),
  state({ authors: [{ authorId: "a", assets: [{ assetId: "x", bytes: 1 }, { assetId: "x", bytes: 1 }] }] }),
  state({ reservations: [{ reservationId: "r", authorId: "a", assetId: "x", bytes: 5, chargedBytes: 6, expiresAtMs: 1 }] }),
  state({ reservations: [{ reservationId: "r", authorId: "a", assetId: "x", bytes: 5, chargedBytes: 5, expiresAtMs: 1 }, { reservationId: "r", authorId: "a", assetId: "y", bytes: 5, chargedBytes: 5, expiresAtMs: 1 }] })];
for (const bad of badState) assert(why(limits, bad as never, req()) === "invalid-request", `state ${JSON.stringify(bad)}`);
const badReq: unknown[] = [undefined, null, req({ objectBytes: 0 }), req({ objectBytes: -5 }), req({ objectBytes: 1.5 }), req({ objectBytes: "400000" as never }), req({ objectBytes: NaN }), req({ nowMs: -1 }), req({ nowMs: undefined }),
  req({ reservationId: "" }), req({ authorId: " " }), req({ assetId: 7 as never }), { ...req(), authorization: undefined }, req({ authorization: { ...pro, verified: "yes" } }), req({ authorization: { ...pro, canEditProject: 1 } }), req({ authorization: { ...pro, entitlement: undefined } }), req({ authorization: { ...pro, entitlement: "" } })];
for (const bad of badReq) assert(why(limits, state(), bad as never) === "invalid-request", `request ${JSON.stringify(bad)}`);
assert(!reserveUpload(limits, state(), undefined as never).decision.allowed && commitReservation(undefined as never, "a").committed === false, "bad input never throws");
// The decision carries no ids and no content.
assert(!JSON.stringify(admitUpload(limits, state(), req({ authorId: "SECRET-AUTHOR", assetId: "SECRET-ASSET" }))).includes("SECRET"), "no identities in the decision");
// Another author\'s pending hold never counts against this author, and writing a hold drops expired ones.
const otherHold = reserveUpload(limits, state({ ...used(99_000_000), authors: [...used(99_000_000).authors, { authorId: "au2", assets: [] }] }), req({ reservationId: "o", authorId: "au2", assetId: "o1", objectBytes: 900_000 }));
assert(otherHold.decision.allowed && why(limits, otherHold.state, req({ reservationId: "m", assetId: "m1", objectBytes: 1_000_000 })) === "allowed", "another author's hold does not use this author's quota");
const expiry = first.state.reservations[0].expiresAtMs;
const rewritten = reserveUpload(limits, { ...first.state, measuredAtMs: expiry - 10 }, req({ reservationId: "later", assetId: "z", nowMs: expiry }));
assert(rewritten.state.reservations.length === 1 && rewritten.state.reservations[0].reservationId === "later", "an expired hold is dropped when a new one is written");
console.log("upload quota checks passed");
