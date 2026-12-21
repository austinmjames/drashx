import { acceptInviteLink } from "@/app/actions/projects";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { accountButtonClass } from "@/app/components/account-fields";

export function AcceptLinkForm({ token, projectTitle, accessLabel }: {
  token: string;
  projectTitle: string;
  accessLabel: string;
}) {
  return (
    <form action={acceptInviteLink} className="grid gap-3">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm leading-6">
        Accept this single-use invite to join <span className="font-medium">{projectTitle}</span> as {accessLabel}.
        The link works once. Joining does not publish your work or add publication credit.
      </p>
      <PendingSubmitButton pendingLabel="Accepting invite…" className={`${accountButtonClass} w-fit`}>
        Accept invite
      </PendingSubmitButton>
    </form>
  );
}
