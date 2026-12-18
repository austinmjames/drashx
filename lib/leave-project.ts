// Claude (#278): leaving a shared project keeps every contribution. Removing
// your own work is a separate change that waits on #281 and authorship records.
// Wording here is provisional until the project-exit policy copy in #281 is final.

export const OWNER_LEAVE_MESSAGE = "An owner can’t leave until ownership is transferred to another collaborator and they accept.";

const LEAVE_ERRORS: Record<string, string> = {
  owner: OWNER_LEAVE_MESSAGE,
  failed: "Couldn’t leave this project. Refresh and try again.",
};

/** Message for a ?leaveError= code; unknown codes, including prototype names, give undefined. */
export function leaveErrorMessage(code: unknown): string | undefined {
  return typeof code === "string" && Object.hasOwn(LEAVE_ERRORS, code) ? LEAVE_ERRORS[code] : undefined;
}
