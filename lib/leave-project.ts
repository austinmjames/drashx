// Claude (#278): leaving a shared project. Wording here is provisional until
// the project-exit policy copy in #281 is reviewed and published.

export type LeaveMode = "keep" | "remove";

export function parseLeaveMode(value: unknown): LeaveMode | null {
  return value === "keep" || value === "remove" ? value : null;
}

/**
 * "Leave and remove my work" stays off until #281 (legal copy) is cleared.
 * Plain leave, which keeps every contribution, is always available.
 */
export function leaveRemoveWorkEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.DRASHX_ENABLE_LEAVE_REMOVE_WORK === "1";
}

export type LeavePreview = {
  repliesRemoved: number;
  commentariesRemoved: number;
  commentariesPlaceholdered: number;
  introNotesRemoved: number;
  introNotesPlaceholdered: number;
  translationsNotRemoved: number;
};

const count = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);

/** Parse the dry-run result of the leave_project database function; null if malformed. */
export function parseLeavePreview(data: unknown): LeavePreview | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const parsed = {
    repliesRemoved: count(row.replies_removed),
    commentariesRemoved: count(row.commentaries_removed),
    commentariesPlaceholdered: count(row.commentaries_placeholdered),
    introNotesRemoved: count(row.intro_notes_removed),
    introNotesPlaceholdered: count(row.intro_notes_placeholdered),
    translationsNotRemoved: count(row.translations_not_removed),
  };
  return Object.values(parsed).some(value => value === null) ? null : (parsed as LeavePreview);
}

export const OWNER_LEAVE_MESSAGE = "An owner can’t leave until ownership is transferred to another collaborator and they accept.";

const LEAVE_ERRORS: Record<string, string> = {
  owner: OWNER_LEAVE_MESSAGE,
  confirm: "Confirm that you want to remove your work, then try again.",
  failed: "Couldn’t leave this project. Refresh and try again.",
  invalid: "Choose how you want to leave, then try again.",
};

/** Message for a ?leaveError= code; unknown codes, including prototype names, give undefined. */
export function leaveErrorMessage(code: unknown): string | undefined {
  return typeof code === "string" && Object.hasOwn(LEAVE_ERRORS, code) ? LEAVE_ERRORS[code] : undefined;
}
