"use client";

import { IconAction } from "@/app/components/icon-action";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Pencil, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { dialogSurfaceClass } from "@/app/components/dialog-surface";
import { ProjectIconBuilder } from "@/app/components/project-icon/ProjectIconBuilder";
import type { ProjectIconConfig, ProjectIconPreviewSurface } from "@/app/components/project-icon/types";
import { iconConfigFromBadge } from "@/lib/project-icon-compat";
import { ProjectBadge } from "@/app/components/project-badge";
import { StatusNotice } from "@/app/components/status-notice";
import { automaticProjectBadge, badgeOptionLabel, parseBadgeGlyph, badgeFills, badgeInks, badgeShapes, badgeSymbols, type ProjectBadgeStyle } from "@/lib/project-badge";
import { updateProjectBadge } from "./project-badge-actions";

function Choices<T extends string>({ name,label,choices,value,onChange,icon }: {
  name:string;label:string;choices:readonly T[];value:T;onChange:(value:T)=>void;icon:(value:T)=>ReactNode;
}){
  return <fieldset className="grid min-w-0 gap-1.5">
    <legend className="text-sm font-medium">{label}</legend>
    <div className="dx-scroll flex min-w-0 snap-x gap-1 overflow-x-auto overscroll-x-contain pb-2">
      {choices.map(choice=><label key={choice} className="relative w-20 shrink-0 snap-start cursor-pointer">
        <input type="radio" name={name} value={choice} checked={value===choice} onChange={()=>onChange(choice)} onFocus={event=>event.currentTarget.parentElement?.scrollIntoView({block:"nearest",inline:"nearest"})} className="peer sr-only"/>
        <span className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle px-1 py-1 text-[11px] text-fg-secondary peer-checked:border-fg-primary peer-checked:bg-md-secondary-container peer-checked:text-fg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring peer-disabled:opacity-50">
          {icon(choice)}<span className="max-w-full text-center leading-tight">{badgeOptionLabel(choice)}</span>
        </span>
      </label>)}
    </div>
  </fieldset>;
}

export function ProjectBadgeSettings({ slug, name, saved, richIconsReady }: { slug: string; name:string; saved?: ProjectBadgeStyle; richIconsReady?:boolean }) {
  const [draft, setDraft] = useState<ProjectBadgeStyle>({...saved??automaticProjectBadge(name),icon_config:undefined});
  const [custom, setCustom] = useState(Boolean(saved));
  const [result, setResult] = useState("");
  const [pending, start] = useTransition();
  const [activeMode, setActiveMode] = useState<"save" | "reset" | null>(null);
  const running = useRef(false);
  const router = useRouter();
  const modal = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const [editorSession,setEditorSession]=useState(0);
  const [siteTheme,setSiteTheme]=useState<ProjectIconPreviewSurface>("light");
  const titleId = useId();
  function openEditor(){setSiteTheme(document.documentElement.classList.contains("dark")?"dark":(document.documentElement.dataset.theme==="sepia"||document.documentElement.classList.contains("sepia"))?"sepia":"light");setEditorSession(s=>s+1);setDraft({...saved??automaticProjectBadge(name),icon_config:undefined});setCustom(Boolean(saved));setResult("");modal.current?.showModal();
    // Start on the title, not Close, so a tap never opens it with a ring around the button.
    heading.current?.focus({preventScroll:true});}
  function closeEditor(){if(!running.current)modal.current?.close();}

  function save(mode: "save" | "reset", form: FormData) {
    if (pending || running.current) return;
    running.current = true;
    setActiveMode(mode);
    form.set("mode", mode);
    setResult("");
    start(async () => {
      try {
        const result = await updateProjectBadge(slug, form);
        if (result === "reset") { setCustom(false); setDraft(automaticProjectBadge(name)); }
        if (result === "saved" || result === "reset") { router.refresh(); modal.current?.close(); }
        setResult(result);
      } catch { setResult("error"); }
      finally { running.current = false; setActiveMode(null); }
    });
  }
  async function saveRich(config:ProjectIconConfig){
    if(running.current)return;
    running.current=true;setActiveMode("save");setResult("");
    try{const form=new FormData();form.set("mode","rich");form.set("icon_config",JSON.stringify(config));
      const result=await updateProjectBadge(slug,form);if(result!=="saved")throw new Error(result==="invalid"?"Choose a valid project icon.":"Couldn’t update the project icon. Try again.");
      setResult("saved");router.refresh();modal.current?.close();
    }finally{running.current=false;setActiveMode(null);}
  }
  function change<K extends keyof ProjectBadgeStyle>(field: K, value: ProjectBadgeStyle[K]) {
    setDraft(prev => ({ ...prev, [field]: value, ...(field==="symbol"&&value==="letter"&&!prev.letter?{letter:automaticProjectBadge(name).letter??"A"}:{}) }));
    setCustom(true);
    setResult("");
  }

  return <div className="grid min-w-0 gap-1">
    <button type="button" aria-label="Edit project icon" title="Edit project icon" onClick={openEditor} className="relative inline-grid size-[4.5rem] shrink-0 place-items-center rounded-2xl hover:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring">
      <ProjectBadge slug={slug} name={name} badge={saved} size="preview"/>
      <span className="absolute bottom-0 end-0 inline-grid size-6 place-items-center rounded-full bg-md-secondary-container text-md-on-secondary-container ring-1 ring-border-subtle"><Pencil aria-hidden="true" className="size-3.5"/></span>
    </button>
    {(result==="saved"||result==="reset")&&<p role="status" className="text-xs text-fg-secondary">{result==="saved"?"Icon saved.":"Automatic icon restored."}</p>}
    <dialog ref={modal} aria-labelledby={titleId} onCancel={event=>{if(running.current)event.preventDefault();}} className={dialogSurfaceClass+" fixed inset-0 m-auto max-h-[90dvh] w-[min(36rem,calc(100%-2rem))] max-w-none overflow-y-auto overscroll-contain !bg-md-surface-container p-0"}>
      <header className="flex items-center justify-between gap-2 px-4 pt-3"><h2 ref={heading} id={titleId} tabIndex={-1} className="text-lg font-semibold outline-none">Project icon</h2><button type="button" aria-label="Close project icon editor" title="Close" onClick={closeEditor} disabled={pending||activeMode!==null} className="inline-grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><X className="size-5" aria-hidden="true"/></button></header>
    {richIconsReady?<div className="min-w-0 px-3 pb-4 sm:px-4">
      <ProjectIconBuilder key={editorSession} initialConfig={iconConfigFromBadge(saved??automaticProjectBadge(name))} projectTitle={name} projectSubtitle="" projectMeta="" siteTheme={siteTheme} onSave={saveRich} saving={activeMode!==null} />
      <button type="button" className={accountSecondaryButtonClass+" mt-3"} disabled={activeMode!==null||pending} onClick={()=>save("reset",new FormData())}><RotateCcw aria-hidden="true" className="size-4"/>Reset to automatic</button>
      {result==="error"&&<StatusNotice tone="error">Couldn’t update the project icon. Try again.</StatusNotice>}
    </div>:<form onSubmit={event => { event.preventDefault(); save("save", new FormData(event.currentTarget)); }} className="grid min-w-0 gap-4 p-4 pt-1">
      <div className="sticky top-0 z-10 flex min-h-16 min-w-0 items-center gap-3 rounded-xl bg-md-surface-container p-2" aria-label="Project icon preview">
        <ProjectBadge slug={slug} name={name} badge={custom ? draft : undefined} size="preview" />
        <div className="min-w-0">
          <p className="text-xs text-fg-secondary">{custom ? "Preview" : "Automatic icon"}</p>
          <p className="text-sm text-fg-secondary">Shown next to your project name.</p>
        </div>
      </div>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <Choices label="Shape" name="shape" choices={badgeShapes} value={draft.shape} onChange={value => change("shape", value)} icon={shape=><ProjectBadge slug={slug} name={name} badge={{...draft,shape,symbol:"none",letter:null}}/>}/>
        <Choices label="Shape color" name="fill" choices={badgeFills} value={draft.fill} onChange={value => change("fill", value)} icon={fill=><span aria-hidden="true" data-badge-fill={fill} className="dx-project-badge size-6 rounded-full border-2 border-[var(--badge-fill-edge)] bg-[var(--badge-fill)]"/>}/>
        <Choices label="Symbol" name="symbol" choices={badgeSymbols} value={draft.symbol} onChange={value => change("symbol", value)} icon={symbol=><ProjectBadge slug={slug} name={name} badge={{...draft,symbol,letter:symbol==="letter"?(draft.letter||"A"):null}}/>}/>
        <Choices label="Symbol color" name="ink" choices={badgeInks} value={draft.ink} onChange={value => change("ink", value)} icon={ink=><span aria-hidden="true" data-badge-ink={ink} className="dx-project-badge size-6 rounded-full border-2 border-[var(--badge-ink-edge)] bg-[var(--badge-ink)]"/>}/>
        {draft.symbol === "letter" && <label className="grid gap-1 text-sm font-medium">Custom
          <input name="letter" dir="auto" value={draft.letter ?? ""} required maxLength={32} aria-invalid={!parseBadgeGlyph(draft.letter)||undefined}
            className={accountControlClass+" w-24 text-center"} onChange={event => change("letter", event.currentTarget.value)} />
          {!parseBadgeGlyph(draft.letter)&&<span className="text-xs font-normal text-fg-secondary">Enter one letter, number or symbol.</span>}
        </label>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <IconAction action="save" label="Save icon" pending={activeMode === "save"} disabled={(pending&&activeMode!=="save") || !custom || (draft.symbol==="letter"&&!parseBadgeGlyph(draft.letter))}/>
        {(saved || custom) && <button type="button" className={`${accountSecondaryButtonClass} disabled:cursor-wait disabled:opacity-45`} onClick={() => save("reset", new FormData())}
          disabled={pending} aria-busy={activeMode === "reset" || undefined}><RotateCcw aria-hidden="true" className="size-4"/>{activeMode === "reset" ? "Resetting…" : "Reset to automatic"}</button>}
      </div>
      {result === "invalid" && <StatusNotice tone="error">Choose a supported icon and enter a single character or symbol.</StatusNotice>}
      {result === "error" && <StatusNotice tone="error">Couldn’t update the project icon. Try again.</StatusNotice>}
      {result === "saved" && <StatusNotice tone="success">Project icon saved.</StatusNotice>}
      {result === "reset" && <StatusNotice tone="success">Automatic project icon restored.</StatusNotice>}
    </form>}
    </dialog>
  </div>;
}
