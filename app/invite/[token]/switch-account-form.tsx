"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { clearCommentaryDraftsOnSignOut } from "@/lib/commentary-draft";

export function InviteSwitchAccountForm({ next }: { next: string }) {
  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const [pending,setPending]=useState(false);
  const submitting=useRef(false);
  return <form action="/auth/sign-out" method="post" onSubmit={async event=>{
    event.preventDefault();const form=event.currentTarget;
    if(submitting.current||!await confirmWorkspaceNavigation()||submitting.current)return;
    submitting.current=true;setPending(true);clearCommentaryDraftsOnSignOut();form.submit();
  }}>
    <input type="hidden" name="inviteNext" value={next}/>
    <button type="submit" className={accountSecondaryButtonClass+" disabled:opacity-45 disabled:cursor-wait"} disabled={pending} aria-busy={pending||undefined}>
      <ButtonProgress pending={pending}><LogOut aria-hidden="true" className="size-4"/>Use a different account</ButtonProgress>
    </button>
  </form>;
}
