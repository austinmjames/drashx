import { createHash } from "node:crypto";

/** The selector must have verified and returned a pinned record, not a raw row. */
export function selectPrivacyForCutover(active, legacyArchive, futureArchive, legacy, future) {
  if (active === legacyArchive && legacy.version === active.version &&
      legacy.publishedAt === active.publishedAt && legacy.title === active.title) return "legacy";
  if (active !== futureArchive || !active || future.version !== active.version ||
      future.publishedAt !== active.publishedAt || future.title !== active.title ||
      createHash("sha256").update(future.body,"utf8").digest("hex") !== active.sha256) return null;
  return "future";
}
