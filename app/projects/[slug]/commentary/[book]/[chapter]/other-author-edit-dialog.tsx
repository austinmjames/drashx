"use client";

import { useRef } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ModalDialog } from "@/app/components/modal-dialog";

export function OtherAuthorEditDialog({ kind, onContinue, onCancel }: {
  kind: "commentary" | "reply"; onContinue: () => void; onCancel: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return <ModalDialog title={`Edit someone else’s ${kind}?`} initialFocus={cancel} onClose={onCancel}
    description="You’re making this change as an admin. The post will still be credited to its original author. Cancel to leave it unchanged."
    footer={<>
      <button ref={cancel} type="button" className={actionButtonClass("quiet")} onClick={onCancel}>Cancel</button>
      <button type="button" className={actionButtonClass("primary")} onClick={onContinue}>Continue editing</button>
    </>} />;
}

