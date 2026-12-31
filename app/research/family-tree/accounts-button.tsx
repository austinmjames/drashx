"use client";

import { Info } from "lucide-react";
import { useState, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ModalDialog } from "@/app/components/modal-dialog";

/** Opens where each family link is written, and where the texts differ. */
export function AccountsButton({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" aria-haspopup="dialog" aria-label={`Sources for ${name}`} title="Sources" onClick={() => setOpen(true)} className={actionButtonClass("quiet", true)}><Info aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>
    {open && <ModalDialog sheet className="text-start" title={name} closeLabel="Close" onClose={() => setOpen(false)}>{children}</ModalDialog>}</>;
}
