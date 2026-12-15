"use client";

import { Copy } from "lucide-react";
import { accountSecondaryButtonClass } from "./account-fields";

export function CopyLink({ url }: { url: string }) {
  return (
    <button
      type="button"
      className={accountSecondaryButtonClass}
      onClick={() => {
        void navigator.clipboard.writeText(url);
      }}
    >
      <Copy aria-hidden="true" className="size-4" /> Copy link
    </button>
  );
}
