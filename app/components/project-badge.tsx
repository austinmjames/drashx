import { BookOpen, FileText, Flame, FolderOpen, Leaf, PenLine, Scale, ScrollText, Sparkles, Star } from "lucide-react";
import type { ProjectBadgeStyle } from "@/lib/project-badge";

const automaticBadges = [
  { tone: "bg-md-primary-container text-md-on-primary-container", Icon: BookOpen },
  { tone: "bg-md-secondary-container text-md-on-secondary-container", Icon: PenLine },
  { tone: "bg-md-primary-container text-md-on-primary-container", Icon: ScrollText },
  { tone: "bg-inverted text-fg-inverted", Icon: FileText },
  { tone: "bg-md-secondary-container text-md-on-secondary-container", Icon: BookOpen },
  { tone: "bg-md-primary-container text-md-on-primary-container", Icon: PenLine },
  { tone: "bg-inverted text-fg-inverted", Icon: ScrollText },
  { tone: "bg-md-secondary-container text-md-on-secondary-container", Icon: FileText },
];
function AutomaticBadge({ slug, large }: { slug: string; large: boolean }) {
  // Based on the stable slug, so a rename or reordering the menu does not change the badge.
  let hash = 2166136261;
  for (const letter of slug) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  const { tone, Icon } = automaticBadges[(hash >>> 24) % automaticBadges.length];
  return <span aria-hidden="true" data-project-badge className={`relative inline-grid shrink-0 place-items-center rounded-lg ${large ? "size-16" : "size-7"} ${tone}`}>
    <FolderOpen className={large ? "size-12" : "size-5"} strokeWidth={1.5} />
    <Icon className={`absolute ${large ? "bottom-3 start-6 size-5" : "bottom-[5px] start-[10px] size-[9px]"}`} strokeWidth={1.5} />
  </span>;
}

const shapes: Record<ProjectBadgeStyle["shape"], string> = {
  folder: "M2 7a2 2 0 0 1 2-2h7l3 3h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z",
  book: "M7 3h15a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z",
  paper: "M7 2h11l5 5v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z",
  shield: "M14 2 24 6v7c0 6-4 10-10 13C8 23 4 19 4 13V6z",
  circle: "M14 2a12 12 0 1 0 0 24 12 12 0 0 0 0-24z",
};
const marks = { leaf: Leaf, flame: Flame, scales: Scale, star: Star, sparkle: Sparkles };

/** The visible project name supplies the accessible identity; its badge is decorative. */
export function ProjectBadge({ slug, badge, size = "normal" }: {
  slug: string; badge?: ProjectBadgeStyle | null; size?: "normal" | "preview";
}) {
  if (!badge) return <AutomaticBadge slug={slug} large={size === "preview"} />;
  const Mark = badge.symbol === "letter" || badge.symbol === "none" ? null : marks[badge.symbol];
  return <span aria-hidden="true" data-project-badge data-badge-fill={badge.fill} data-badge-ink={badge.ink}
    className={`dx-project-badge relative inline-grid shrink-0 place-items-center ${size === "preview" ? "size-16" : "size-7"}`}>
    <svg viewBox="0 0 28 28" className="absolute inset-0 size-full" fill="var(--badge-fill)" aria-hidden="true">
      <path d={shapes[badge.shape]} stroke="var(--badge-ink)" strokeWidth=".9" strokeLinejoin="round" />
      {badge.shape === "paper" && <path d="M18 2v5h5" fill="none" stroke="var(--badge-ink)" strokeWidth=".75" />}
      {badge.shape === "book" && <path d="M7.5 3v22" fill="none" stroke="var(--badge-ink)" strokeWidth=".7" />}
    </svg>
    <span className={`relative inline-flex items-center justify-center font-semibold leading-none ${badge.shape === "folder" ? "translate-y-px" : ""} ${size === "preview" ? "size-7 text-xl" : "size-3 text-[10px]"}`}>
      {badge.symbol === "letter" ? <bdi>{[...(badge.letter ?? "")][0]}</bdi> : Mark && <Mark className="size-full" strokeWidth={1.7} />}
    </span>
  </span>;
}
