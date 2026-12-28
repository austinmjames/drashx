"use client";

import {useState} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {ModalDialog} from "@/app/components/modal-dialog";
import {semanticIcons} from "@/app/components/semantic-icons";

export function TopicSource() {
  const [open,setOpen]=useState(false),Icon=semanticIcons.cite;
  return <>
    <button type="button" aria-haspopup="dialog" className={`${actionButtonClass("quiet")} justify-self-start -ms-2 text-fg-secondary`} onClick={()=>setOpen(true)}>
      <Icon aria-hidden="true" className="size-4"/>Sources
    </button>
    {open&&<ModalDialog title="Sources" sheet closeLabel="Close" onClose={()=>setOpen(false)}>
      <p className="text-sm leading-6 text-fg-secondary pb-2">Topic references adapted from <a className="underline underline-offset-4" href="https://www.openbible.info/topics/" target="_blank" rel="noreferrer">OpenBible.info</a> (<a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>); topic selection, passage filtering and verse-number conversion by DrashX.</p>
    </ModalDialog>}
  </>;
}
