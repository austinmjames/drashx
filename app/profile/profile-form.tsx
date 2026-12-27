"use client";
import { FormLock } from "@/app/components/form-lock";
import { ButtonProgress } from "@/app/components/button-progress";
import { actionButtonClass } from "@/app/components/action-button";
import { semanticIcons } from "@/app/components/semantic-icons";
import { PublicPortfolio } from "@/app/components/profile-portfolio";
import { StatusLine } from "@/app/components/status-line";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { profileSaveErrors, type ProfileSaveError } from "@/lib/profile-save-errors";
import type { PortfolioState } from "@/lib/profile-portfolio";
import { liveProfileDraft, type PreviewProject } from "@/lib/profile-live-preview";
import { profilePreview, type ProfileDraft } from "@/lib/public-profile";
import { badgesFromForm, type ProfileBadge } from "@/lib/profile-badges";
import { ProfileCard } from "./profile-card";

/** The saved values as text, to tell whether anything is unsaved. The avatar saves on its own. */
function contents(form:HTMLFormElement){
  return JSON.stringify([...new FormData(form)].filter(([name])=>name!=="profile_revision"&&name!=="portfolio_revision"&&!name.startsWith("avatar_preview")).map(([name,value])=>[name,value instanceof File?`${value.name}:${value.size}`:value]));
}
/** A browser may put typed text back before this page starts, such as after a reload. */
const restored=(form:HTMLFormElement)=>[...form.elements].some(field=>field instanceof HTMLTextAreaElement?field.value!==field.defaultValue:field instanceof HTMLInputElement&&field.type!=="hidden"&&(field.type==="checkbox"||field.type==="radio"?field.checked!==field.defaultChecked:field.type!=="file"&&field.value!==field.defaultValue));

const barNote="pointer-events-auto max-w-full rounded-2xl border border-border-subtle bg-md-dialog px-4 py-2 shadow-lg";

const noBadges:readonly ProfileBadge[]=[];

export function ProfileForm({ action, children, identity, footer, portfolio, badges=noBadges, initial, revision, projects,projectBioAvailable=false }: {
  action: (data: FormData) => Promise<{error:ProfileSaveError}>;
  /** Links kept above the Save bar. */ footer?:ReactNode; portfolio:PortfolioState|null; badges?:readonly ProfileBadge[];
  children: ReactNode; identity:ReactNode; initial:ProfileDraft;revision:string; projects:readonly PreviewProject[];projectBioAvailable?:boolean;
}) {
  const form=useRef<HTMLFormElement>(null);
  const identityRef=useRef<HTMLDivElement>(null);
  const [draft,setDraft]=useState(initial),[saving,startSaving]=useTransition(),[dirty,setDirty]=useState(false),[error,setError]=useState("");
  const [counts,setCounts]=useState({projects:portfolio?.showProjects,commentary:portfolio?.showCommentary,articles:portfolio?.showArticles});
  const [shownBadges,setShownBadges]=useState(badges);
  const baseline=useRef<string|null>(null);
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
      setDraft(liveProfileDraft(data,initial,projects));setDirty(contents(current)!==baseline.current);
      setCounts({projects:data.has("show_project_count"),commentary:data.has("show_commentary_count"),articles:data.has("show_article_count")});
      setShownBadges(badgesFromForm(data));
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
    if(baseline.current===null){baseline.current=restored(element)?"":contents(element);if(!baseline.current)schedule();}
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
  const save=(data:FormData)=>startSaving(async()=>{
    try{
      const failed=profileSaveErrors[(await action(data)).error],panel="panel" in failed&&form.current?.querySelector<HTMLDetailsElement>(`details[data-panel="${failed.panel}"]`);
      if(panel)panel.open=true;
      setError(failed.message);
    }catch(problem){unstable_rethrow(problem);setError("The profile could not be saved. Check your connection and try again.");}
  });
  const expands=draft.published&&(!initial.published||!!draft.search_discoverable&&!initial.search_discoverable);
  const shown=portfolio?.enabled?portfolio:null;
  return <div className="grid min-w-0 gap-3 [&_input]:scroll-mb-20 [&_textarea]:scroll-mb-20">
  <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
    <div className="grid min-w-0 content-start gap-3"><div ref={identityRef} className="grid min-w-0 gap-3"><FormLock pending={saving}>{identity}</FormLock></div>
    <form ref={form} action={save} id="profile-editor" className="grid min-w-0 content-start gap-3 scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)]"
      onInput={schedule} onChange={schedule}
      // Not left to `action`, which would empty the fields again when a save is refused.
      onSubmit={event=>{event.preventDefault();if(!saving)save(new FormData(event.currentTarget));}}
      onInvalidCapture={event=>{
        if(invalid.current||!(event.target instanceof HTMLElement))return;
        invalid.current=true;queueMicrotask(()=>{invalid.current=false;});
        const section=event.target.closest("details");
        if(section)section.open=true;
      }}><input type="hidden" name="profile_revision" value={profileRevision}/><FormLock pending={saving}>{children}</FormLock></form></div>
    <aside id="profile-preview" aria-labelledby="preview-heading" className="grid min-w-0 scroll-mt-[calc(var(--site-header-height,5rem)+0.5rem)] content-start gap-3 lg:sticky lg:top-[calc(var(--site-header-height,5rem)+1rem)] lg:self-start">
      <div>
        <h2 id="preview-heading" className="text-sm font-semibold">Preview</h2>
        <p className="text-xs text-fg-secondary">{draft.published?(draft.search_discoverable?"Public after saving.":"Unlisted after saving."):"Only you can see it."}</p>
      </div>
      <ProfileCard badges={shownBadges} preview={profilePreview(draft)} localImage={localImage}/>
      {projectBioAvailable&&draft.show_bio_project&&<section aria-label="Project collaborator bio preview" className="grid gap-1 rounded-xl border border-border-subtle p-3"><h3 className="text-sm font-semibold">Project collaborator preview</h3><p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm text-fg-secondary">{draft.bio||"No bio entered."}</p></section>}
      {shown&&<PublicPortfolio preview value={{works:shown.showWorks?shown.selected.flatMap(id=>shown.candidates.find(work=>work.id===id)??[]):[],projects:counts.projects?shown.eligible.projects:null,commentary:counts.commentary?shown.eligible.commentary:null,articles:counts.articles?shown.eligible.articles:null}}/>}
    </aside>
  </div>
  {footer}
  {(dirty||saving||error)&&<div data-profile-save-bar className="pointer-events-none sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mx-auto grid w-full max-w-md min-w-0 justify-items-center gap-1 lg:ms-0 xl:bottom-4">
    {error&&!saving?<StatusLine error className={barNote}>{error}</StatusLine>:expands?<StatusLine className={barNote}>{draft.search_discoverable?"Saving makes your profile public":"Saving makes your profile unlisted"}</StatusLine>:null}
    {/* Not `disabled` while it saves, which would drop keyboard focus. */}
    <button type="submit" form="profile-editor" aria-label={saving?"Saving…":undefined} aria-busy={saving||undefined} aria-disabled={saving||undefined} onClick={event=>{if(saving)event.preventDefault();}} className={`${actionButtonClass("primary")} pointer-events-auto before:shadow-lg ${saving?"cursor-wait":""}`}>
      <ButtonProgress pending={saving}><semanticIcons.save aria-hidden="true" className="size-4 shrink-0"/>Save changes</ButtonProgress>
    </button>
  </div>}
  </div>;
}
