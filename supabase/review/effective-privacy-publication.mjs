import { createHash } from "node:crypto";

/**
 * Review-only cutover selector. The input is the first two required privacy
 * rows SELECTed in DESC published_at, DESC version order, exactly as the
 * invitation gate does. It is not a fallback for a database error.
 * A reviewed artifact is pinned in source before publication, not taken from
 * request, database, browser, or a feature flag.
 */
export function effectivePrivacyPublication(rows, reviewed, now = Date.now()) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 2) return null;
  const [active, prior] = rows;
  if (active?.slug !== "privacy" || active.requires_acceptance !== true ||
      typeof active.body !== "string" || !active.body ||
      typeof active.title !== "string" ||
      typeof active.version !== "string" ||
      !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(active.version)) return null;
  const at = Date.parse(active.published_at);
  // Do not skip over future, ambiguous, or unknown rows. The invite gate
  // selects the newest required row even if it was published prematurely.
  if (!Number.isFinite(now) || !Number.isFinite(at) || at > now) return null;
  if (prior) {
    const earlier = Date.parse(prior.published_at);
    if (prior.slug !== "privacy" || prior.requires_acceptance !== true ||
      !Number.isFinite(earlier) || earlier >= at) return null;
  }
  const approved = reviewed.filter(entry => entry.version === active.version);
  if (approved.length !== 1) return null;
  const [match] = approved;
  if (match.publishedAt !== new Date(at).toISOString() ||
      match.title !== active.title ||
      match.sha256 !== createHash("sha256").update(active.body, "utf8").digest("hex")) return null;
  return match;
}

/** A changed document needs a new explicit choice, never recycled from the old one. */
export function privacyAcknowledgmentMatches(snapshot, effective) {
  return effective != null && snapshot?.version === effective.version &&
    snapshot.publishedAt === effective.publishedAt &&
    snapshot.sha256 === effective.sha256;
}
