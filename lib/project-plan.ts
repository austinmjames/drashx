// Pass an account from server-side auth.getUser(), never client-editable user metadata.
export const ownedProjectProClaim = "drashx_pro_for_owned_projects";

type VerifiedAccount = { id: string; app_metadata?: Record<string, unknown> };

export function hasComplimentaryProjectPro(
  account: VerifiedAccount | null,
  projectOwnerId: string,
  membershipRole: string,
): boolean {
  return account !== null &&
    membershipRole === "owner" &&
    account.id === projectOwnerId &&
    account.app_metadata?.[ownedProjectProClaim] === true;
}
