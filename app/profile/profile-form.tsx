"use client";
import { FormLock, FormPending } from "@/app/components/form-lock";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";

import { LockKeyhole } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { liveProfileDraft, type PreviewProject } from "@/lib/profile-live-preview";
import { profilePreview, type ProfileDraft } from "@/lib/public-profile";
import { ProfileCard } from "./profile-card";

export function ProfileForm({ action, unpublishAction, children, identity, initial, revision, projects,projectBioAvailable=false }: {
  action: (data: FormData) => void | Promise<void>;
  unpublishAction: () => void | Promise<void>;
  children: ReactNode; identity:ReactNode; initial:ProfileDraft;revision:string; projects:readonly PreviewProject[];projectBioAvailable?:boolean;
}) {
  const form=useRef<HTMLFormElement>(null);
  const identityRef=useRef<HTMLDivElement>(null);
  const [draft,setDraft]=useState(initial),[saving,setSaving]=useState(false);
  const [profileRevision,setProfileRevision]=useState(revision);
  const [localImage,setLocalImage]=useState<string|null>(null);
  const currentImage=useRef<{file:File;url:string}|null>(null);
  const frame=useRef<number>(0);
  const invalid=useRef(false);
  const schedule=useCallback(()=>{
    cancelAnimationFrame(frame.current);
    frame.current=requestAnimationFrame(()=>{
      const current=form.current;
      // Locked fields are left out of FormData, so the preview keeps what it had.
      if(!current||current.querySelector(":scope > fieldset:disabled"))return;
      const data=new FormData(current);
      setDraft(liveProfileDraft(data,initial,projects));
      const file=(current.elements.namedItem("image") as HTMLInputElement|null)?.files?.[0];
      const eligible=file&&file.size>0&&file.size<=700_000&&["image/jpeg","image/png","image/webp"].includes(file.type);
      if(eligible&&currentImage.current?.file===file)return;
      if(currentImage.current)URL.revokeObjectURL(currentImage.current.url);
      currentImage.current=eligible?{file,url:URL.createObjectURL(file)}:null;
      setLocalImage(currentImage.current?.url??null);
    });
  },[initial,projects]);
  useEffect(()=>{
    const element=form.current,identityElement=identityRef.current;
    if(!element)return;
    const notify=()=>schedule();
    const onAvatarSaved=(event:Event)=>{if(event instanceof CustomEvent&&typeof event.detail?.revision==="string"){setProfileRevision(event.detail.revision);schedule();}};
    const accordion=(event:Event)=>{
      const panel=event.target;
      if(!(panel instanceof HTMLDetailsElement)||!panel.open||panel.getAttribute("name")!=="profile-panel")return;
      for(const other of element.querySelectorAll<HTMLDetailsElement>('details[name="profile-panel"]'))if(other!==panel)other.open=false;
    };
    element.addEventListener("toggle",accordion,true);
    element.addEventListener("dx-select-value-change",notify);
    element.addEventListener("dx-avatar-saved",onAvatarSaved);
    identityElement?.addEventListener("input",notify);
    identityElement?.addEventListener("change",notify);
    identityElement?.addEventListener("dx-select-value-change",notify);
    identityElement?.addEventListener("dx-avatar-saved",onAvatarSaved);
    return()=>{
      element.removeEventListener("toggle",accordion,true);
      element.removeEventListener("dx-select-value-change",notify);
      element.removeEventListener("dx-avatar-saved",onAvatarSaved);
      identityElement?.removeEventListener("input",notify);
      identityElement?.removeEventListener("change",notify);
      identityElement?.removeEventListener("dx-select-value-change",notify);
      identityElement?.removeEventListener("dx-avatar-saved",onAvatarSaved);
      cancelAnimationFrame(frame.current);
      if(currentImage.current)URL.revokeObjectURL(currentImage.current.url);
      currentImage.current=null;
    };
  },[schedule]);
  return <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
    <div className="grid min-w-0 content-start gap-3"><div ref={identityRef} className="grid min-w-0 gap-3"><FormLock pending={saving}>{identity}</FormLock></div>
    <form ref={form} action={action} id="profile-editor" className="grid min-w-0 content-start gap-3 scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)]"
      onInput={schedule} onChange={schedule}
      onInvalidCapture={event=>{
        if(invalid.current||!(event.target instanceof HTMLElement))return;
        invalid.current=true;queueMicrotask(()=>{invalid.current=false;});
        const section=event.target.closest("details");
        if(section)section.open=true;
      }}><input type="hidden" name="profile_revision" value={profileRevision}/><FormPending onChange={setSaving}/><FormLock>{children}</FormLock></form></div>
    <aside id="profile-preview" aria-labelledby="preview-heading" className="grid min-w-0 scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)] content-start gap-3 lg:sticky lg:top-[calc(var(--site-header-height,5rem)+1rem)] lg:self-start">
      <div>
        <h2 id="preview-heading" className="text-sm font-semibold">Preview</h2>
        <p className="text-xs text-fg-secondary">{draft.published?(draft.search_discoverable?"Public and searchable after saving.":"Public after saving; not listed in search."):"Private until you publish."}</p>
      </div>
      <ProfileCard preview={profilePreview(draft)} localImage={localImage}/>
      {projectBioAvailable&&draft.show_bio_project&&<section aria-label="Project collaborator bio preview" className="grid gap-1 rounded-xl border border-border-subtle p-3"><h3 className="text-sm font-semibold">Project collaborator preview</h3><p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm text-fg-secondary">{draft.bio||"No bio entered."}</p></section>}

      {initial.published&&<form action={unpublishAction}><PendingSubmitButton pendingLabel="Unpublishing profile…" className={accountSecondaryButtonClass}><LockKeyhole aria-hidden="true" className="size-4"/> Unpublish profile</PendingSubmitButton></form>}
    </aside>
  </div>;
}
