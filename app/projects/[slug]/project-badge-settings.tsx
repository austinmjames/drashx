"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { ChevronDown, Image as ImageIcon, RotateCcw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { ProjectBadge } from "@/app/components/project-badge";
import { StatusNotice } from "@/app/components/status-notice";
import { badgeDraftDefault, badgeFills, badgeInks, badgeShapes, badgeSymbols, type ProjectBadgeStyle } from "@/lib/project-badge";
import { updateProjectBadge } from "./project-badge-actions";

function Choices<T extends string>({ name,label,choices,value,onChange,icon }: {
  name:string;label:string;choices:readonly T[];value:T;onChange:(value:T)=>void;icon:(value:T)=>ReactNode;
}){
  return <fieldset className="grid min-w-0 gap-1.5">
    <legend className="text-sm font-medium">{label}</legend>
    <div className="grid grid-cols-5 gap-1">
      {choices.map(choice=><label key={choice} className="relative min-w-0 cursor-pointer">
        <input type="radio" name={name} value={choice} checked={value===choice} onChange={()=>onChange(choice)} className="peer sr-only"/>
        <span className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle px-1 py-1 text-[11px] text-fg-secondary peer-checked:border-md-primary peer-checked:bg-md-secondary-container peer-checked:text-fg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring peer-disabled:opacity-50">
          {icon(choice)}<span className="max-w-full truncate">{choice[0].toUpperCase()+choice.slice(1)}</span>
        </span>
      </label>)}
    </div>
  </fieldset>;
}

export function ProjectBadgeSettings({ slug, saved }: { slug: string; saved?: ProjectBadgeStyle }) {
  const [draft, setDraft] = useState<ProjectBadgeStyle>(saved ?? badgeDraftDefault);
  const [custom, setCustom] = useState(Boolean(saved));
  const [result, setResult] = useState("");
  const [pending, start] = useTransition();
  const [activeMode, setActiveMode] = useState<"save" | "reset" | null>(null);
  const running = useRef(false);
  const router = useRouter();

  function save(mode: "save" | "reset", form: FormData) {
    if (pending || running.current) return;
    running.current = true;
    setActiveMode(mode);
    form.set("mode", mode);
    setResult("");
    start(async () => {
      try {
        const result = await updateProjectBadge(slug, form);
        if (result === "reset") { setCustom(false); setDraft(badgeDraftDefault); }
        if (result === "saved" || result === "reset") router.refresh();
        setResult(result);
      } catch { setResult("error"); }
      finally { running.current = false; setActiveMode(null); }
    });
  }
  function change<K extends keyof ProjectBadgeStyle>(field: K, value: ProjectBadgeStyle[K]) {
    setDraft(prev => ({ ...prev, [field]: value }));
    setCustom(true);
    setResult("");
  }

  return <details className="group w-full rounded-2xl bg-md-surface-container">
    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
      <ImageIcon aria-hidden="true" className="size-4 shrink-0" /> <span className="flex-1">Project icon</span><ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180"/>
    </summary>
    <form onSubmit={event => { event.preventDefault(); save("save", new FormData(event.currentTarget)); }} className="grid min-w-0 gap-4 p-4 pt-1">
      <div className="sticky top-[calc(var(--site-header-height,5rem)+0.25rem)] z-10 flex min-h-16 min-w-0 items-center gap-3 rounded-xl bg-md-surface-container p-2" aria-label="Project icon preview">
        <ProjectBadge slug={slug} badge={custom ? draft : undefined} size="preview" />
        <div className="min-w-0">
          <p className="text-xs text-fg-secondary">{custom ? "Preview" : "Automatic icon"}</p>
          <p className="text-sm text-fg-secondary">Shown next to your project name.</p>
        </div>
      </div>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <Choices label="Shape" name="shape" choices={badgeShapes} value={draft.shape} onChange={value => change("shape", value)} icon={shape=><ProjectBadge slug={slug} badge={{...draft,shape,symbol:"none",letter:null}}/>}/>
        <Choices label="Shape color" name="fill" choices={badgeFills} value={draft.fill} onChange={value => change("fill", value)} icon={fill=><span aria-hidden="true" data-badge-fill={fill} className="dx-project-badge size-6 rounded-full border border-border-subtle bg-[var(--badge-fill)]"/>}/>
        <Choices label="Symbol" name="symbol" choices={badgeSymbols} value={draft.symbol} onChange={value => change("symbol", value)} icon={symbol=><ProjectBadge slug={slug} badge={{...draft,symbol,letter:symbol==="letter"?(draft.letter||"A"):null}}/>}/>
        <Choices label="Symbol color" name="ink" choices={badgeInks} value={draft.ink} onChange={value => change("ink", value)} icon={ink=><span aria-hidden="true" data-badge-ink={ink} className="dx-project-badge size-6 rounded-full border border-border-subtle bg-[var(--badge-ink)]"/>}/>
        {draft.symbol === "letter" && <label className="grid gap-1 text-sm font-medium">Letter or number
          <input name="letter" dir="auto" value={draft.letter ?? ""} required maxLength={4}
            className={accountControlClass} onChange={event => change("letter", event.currentTarget.value)} />
        </label>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={`${accountButtonClass} disabled:cursor-not-allowed disabled:opacity-45`} type="submit" disabled={pending || !custom} aria-busy={activeMode === "save" || undefined}><Save aria-hidden="true" className="size-4"/>{activeMode === "save" ? "Saving…" : "Save icon"}</button>
        {(saved || custom) && <button type="button" className={`${accountSecondaryButtonClass} disabled:cursor-wait disabled:opacity-45`} onClick={() => save("reset", new FormData())}
          disabled={pending} aria-busy={activeMode === "reset" || undefined}><RotateCcw aria-hidden="true" className="size-4"/>{activeMode === "reset" ? "Resetting…" : "Reset to automatic"}</button>}
      </div>
      {result === "invalid" && <StatusNotice tone="error">Choose a supported icon and enter just one letter or number.</StatusNotice>}
      {result === "error" && <StatusNotice tone="error">Couldn’t update the project icon. Try again.</StatusNotice>}
      {result === "saved" && <StatusNotice tone="success">Project icon saved.</StatusNotice>}
      {result === "reset" && <StatusNotice tone="success">Automatic project icon restored.</StatusNotice>}
    </form>
  </details>;
}
