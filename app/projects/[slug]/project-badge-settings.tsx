"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import { showActionToast } from "@/app/components/action-toast";
import { LookBuilder, lookName, type LookGroup } from "@/app/components/look-builder";
import { badgeBackground, ProjectBadge } from "@/app/components/project-badge";
import { automaticProjectBadge, badgeAccents, badgeFills, badgeFrames, badgeShapes, badgeSymbolGroups, parseBadgeGlyph, parseProjectBadge, shuffleBadge, type ProjectBadgeStyle } from "@/lib/project-badge";
import { updateProjectBadge } from "./project-badge-actions";

const noBackground = "linear-gradient(to top right, transparent 47%, currentColor 47% 53%, transparent 53%)";
export function ProjectBadgeSettings({ slug, name, saved }: { slug: string; name: string; saved?: ProjectBadgeStyle }) {
  const [open, setOpen] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null), router = useRouter(), automatic = automaticProjectBadge(name);
  const close = () => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); };
  async function save(badge: ProjectBadgeStyle | null) {
    setPending(true); setError("");
    try {
      const result = await updateProjectBadge(slug, badge);
      if (result !== "saved" && result !== "reset") { setError("Couldn’t save the icon. Try again."); return; }
      router.refresh(); close(); requestAnimationFrame(() => showActionToast("Icon saved.", "success", { durationMs: 5000 }));
    } catch { setError("Couldn’t save the icon. Try again."); }
    finally { setPending(false); }
  }
  const change = (badge: ProjectBadgeStyle, next: Partial<ProjectBadgeStyle>): ProjectBadgeStyle => {
    const merged = { ...badge, ...next };
    // A background needs a shape to fill.
    if (merged.shape === "none" && merged.fill !== "none") { if (next.shape) merged.fill = "none"; else merged.shape = "rounded-square"; }
    return { ...merged, letter: merged.symbol === "letter" ? merged.letter ?? automatic.letter ?? "A" : null };
  };
  const groups = (badge: ProjectBadgeStyle, set: (next: Partial<ProjectBadgeStyle>) => void): LookGroup<ProjectBadgeStyle>[] => [
    { key: "symbol", label: "Symbol", fields: [
      { key: "symbol", label: "Letter", options: ["letter", "none"], name: value => value === "letter" ? "Letter" : "No symbol", extra: badge.symbol === "letter" &&
        <div className="mt-2 w-16"><input dir="auto" aria-label="Letter or symbol" value={badge.letter ?? ""} maxLength={16} aria-invalid={!parseBadgeGlyph(badge.letter) || undefined} onChange={event => set({ letter: event.currentTarget.value })} className={`${accountControlClass} text-center`} /></div> },
      { key: "symbol", label: "Study", options: badgeSymbolGroups.study },
      { key: "symbol", label: "Faith", options: badgeSymbolGroups.faith },
      { key: "symbol", label: "More", options: badgeSymbolGroups.more },
    ] },
    { key: "shape", label: "Shape", fields: [{ key: "shape", label: "Shape", options: badgeShapes }] },
    { key: "detail", label: "Details", fields: [{ key: "frame", label: "Frame", options: badgeFrames }, { key: "accent", label: "Accent", options: badgeAccents }] },
    { key: "color", label: "Color", fields: [{ key: "fill", label: "Background", options: badgeFills, name: value => value === "none" ? "No background" : lookName(value), swatch: value => badgeBackground(value as ProjectBadgeStyle["fill"]) ?? noBackground }] },
  ];
  return <>
    <button ref={trigger} type="button" aria-label="Edit project icon" title="Edit project icon" onClick={() => { setError(""); setOpen(true); }} className="relative inline-grid size-[4.5rem] shrink-0 place-items-center rounded-2xl hover:bg-fg-primary/5 focus-visible:outline-2 focus-visible:outline-focus-ring">
      <ProjectBadge slug={slug} name={name} badge={saved} size="preview" />
      <span className="absolute bottom-0 end-0 grid size-6 place-items-center rounded-full border-2 border-surface bg-md-surface-high text-fg-primary"><Pencil aria-hidden="true" className="size-3" /></span>
    </button>
    {open && <LookBuilder title="Project icon" initial={saved ?? automatic} isDefault={!saved} fallback={automatic} groups={groups} change={change} shuffle={badge => shuffleBadge(badge)} valid={badge => Boolean(parseProjectBadge(badge))} saving={pending} error={error}
      draw={(badge, className) => <span className={`inline-block ${className}`}><ProjectBadge slug={slug} name={name} badge={badge} size="fill" /></span>} drawDefault={className => <span className={`inline-block ${className}`}><ProjectBadge slug={slug} name={name} size="fill" /></span>}
      onSave={badge => void save(badge)} onClose={close} />}
  </>;
}
