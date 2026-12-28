import { Gem, Landmark, ShieldCheck, Star, type LucideIcon } from "lucide-react";
import { PROFILE_BADGES, type ProfileBadge } from "@/lib/profile-badges";
import { infoPillClass } from "./neutral-pill";

const icons: Record<ProfileBadge, LucideIcon> = { founder: Landmark, staff: ShieldCheck, vip: Star, pro: Gem };

/** The badges a person chose to show (#647). Each has its own shape and its name in words. */
export function ProfileBadges({ badges }: { badges: readonly ProfileBadge[] }) {
  if (!badges.length) return null;
  return <ul aria-label="Badges" className="mt-1 flex min-w-0 flex-wrap gap-1">{PROFILE_BADGES.flatMap(([key, label]) => {
    if (!badges.includes(key)) return [];
    const Icon = icons[key];
    return [<li key={key} data-badge={key} className={infoPillClass}><Icon aria-hidden="true" className="size-3.5 shrink-0" />{label}</li>];
  })}</ul>;
}
