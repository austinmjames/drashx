"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "./account-fields";
import { showActionToast } from "./action-toast";

export function CopyLink({ path, email }: { path: string; email?: string }) {
  const [manualLink, setManualLink] = useState("");

  async function copy() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      showActionToast("Invite link copied.");
    } catch {
      setManualLink(url);
      showActionToast("Select and copy the invite link below.", "error");
    }
  }

  return (
    <div className={manualLink ? "grid min-w-0 grow gap-2" : ""}>
      <button type="button" className={`${accountSecondaryButtonClass} w-fit`} onClick={() => void copy()} aria-label={email ? `Copy invite link for ${email}` : "Copy single-use invite link"}>
        <Copy aria-hidden="true" className="size-4" /> Copy link
      </button>
      {manualLink ? (
        <label className="grid gap-1 text-sm">
          Invite link
          <input className={accountControlClass} readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />
        </label>
      ) : null}
    </div>
  );
}
