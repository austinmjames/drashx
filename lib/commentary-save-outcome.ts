/** Only a known rejection of the database operation clears creation uncertainty.
 * A missing reply, gateway error, transport failure or unknown code can arrive
 * after a committed insert. Do not automatically replay it. */
export function definiteCommentaryRejection(code: unknown): boolean {
  return typeof code==="string" && ["40001","22023","22001","23502","23503","23505","23514","42501","42883","PGRST202"].includes(code);
}
