import { avatarSrc, parseAvatar, type Avatar } from "@/lib/avatar";
import { semanticIcons } from "./semantic-icons";

/** The picture itself, always round. Decorative: the person's name is next to it. */
export function AvatarImage({ src, className }: { src: string; className: string }) {
  // A small vector, already as light as it gets, so there is nothing for the image service to do.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={96} height={96} decoding="sync" fetchPriority="low" draggable={false} data-avatar="custom" className={`inline-block shrink-0 rounded-full bg-fg-primary/10 ${className}`} />;
}
/** Someone's avatar, or the plain default: their initial if there is one, else a person. */
export function ProfileAvatar({ style, className = "size-8", fallback }: { style: Avatar | null | undefined; className?: string; fallback?: string }) {
  const avatar = parseAvatar(style);
  if (avatar) return <AvatarImage src={avatarSrc(avatar)} className={className} />;
  return <span aria-hidden="true" data-avatar="default" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-fg-primary/10 font-semibold text-fg-secondary ${className}`}>{fallback || <semanticIcons.profile className="size-1/2" />}</span>;
}
