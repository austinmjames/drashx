import type { ProjectTranslationEditingStatus } from "./catalog-rights";

/** Copy only: the studio's existing authorization and editing gates remain
 * authoritative. A known unavailable workflow is not a retryable load error. */
export function translationEditingBlockedMessage(
  status: ProjectTranslationEditingStatus | undefined,
  mayAddCommentary: boolean,
): string {
  if (status === "unavailable") {
    return "Translation editing is not yet available for this text." +
      (mayAddCommentary ? " You can still add commentary." : "");
  }
  if (status === "read-only") {
    return "The reference translation is read-only." +
      (mayAddCommentary ? " You can still add commentary." : "");
  }
  return "Translation editing is temporarily unavailable. Reload to check the edition.";
}
