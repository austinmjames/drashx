import { parseAvatar, type Avatar } from "@/lib/avatar";
import { AvatarArt } from "./avatar-art";
import { semanticIcons } from "./semantic-icons";

/** Someone's avatar, or the plain default: their initial if there is one, else a person. */
export function ProfileAvatar({ style, className = "size-8", fallback }: { style: Avatar | null | undefined; className?: string; fallback?: string }) {
  const avatar = parseAvatar(style);
  if (avatar) return <AvatarArt avatar={avatar} className={className} />;
  return <span aria-hidden="true" data-avatar="default" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-fg-primary/10 font-semibold text-fg-secondary ${className}`}>{fallback || <semanticIcons.profile className="size-1/2" />}</span>;
}
