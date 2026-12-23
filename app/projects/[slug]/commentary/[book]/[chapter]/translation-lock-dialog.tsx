"use client";

import { useEffect, useId, useRef, useState } from "react";
import { normalizeNamedTranslation } from "@/lib/named-project-translations";
import { accountButtonClass, accountSecondaryButtonClass, accountControlClass } from "@/app/components/account-fields";

export function TranslationLockDialog({ edition, naming, onContinue, onCancel }: {
  edition?: string; naming?: {category:string;original:string;initial:string}; onContinue: (name?:string) => void; onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  const input = useId();
  const [name,setName]=useState(naming?.initial??"");
  const validName=normalizeNamedTranslation(name);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => { if (element.open) element.close(); };
  }, []);

  return <dialog ref={dialog} aria-labelledby={title} aria-describedby={description}
    onCancel={event => { event.preventDefault(); onCancel(); }}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-md-dialog p-6 text-fg-primary shadow-xl backdrop:bg-scrim/50">
    <h2 id={title} className="mb-3 text-xl font-semibold">{naming?"Name this edited translation":"The first edit locks this project’s translation"}</h2>
    <p id={description} className="text-sm leading-6 text-fg-secondary">
      {naming?<>Your edited translation for <strong>{naming.category}</strong> stays separate from <strong>{naming.original}</strong>. Its name is saved only when you save a translation edit. You can rename it in Project Settings.</>:<>Saving the first edit will lock <strong>{edition}</strong> as the base translation for everyone in this project. You can still compare other editions.</>} {naming&&edition&&<>The first saved edit also locks the project base: {edition}. </>}Canceling leaves the project unchanged.
    </p>
    {naming&&<div className="mt-4 grid gap-2"><label htmlFor={input} className="text-sm font-medium">Edited translation name</label><input id={input} className={accountControlClass} dir="auto" maxLength={240} value={name} onChange={event=>setName(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing&&validName){event.preventDefault();onContinue(validName);}}}/></div>}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button ref={cancel} type="button" className={accountSecondaryButtonClass} onClick={onCancel}>Cancel</button>
      <button type="button" className={accountButtonClass} disabled={Boolean(naming&&!validName)} onClick={()=>onContinue(naming?validName??undefined:undefined)}>Continue editing</button>
    </div>
  </dialog>;
}
