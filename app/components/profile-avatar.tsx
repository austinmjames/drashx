import { avatarSrc, parseAvatar, type Avatar } from "@/lib/avatar";
import { semanticIcons } from "./semantic-icons";

/** Decorative portrait. Only navigation uses the transparent, head-only artwork. */
export function AvatarImage({ src, className, variant = "default" }: { src: string; className: string; variant?: "default" | "navigation" }) {
  // A small vector, already as light as it gets, so there is nothing for the image service to do.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={96} height={96} decoding="sync" fetchPriority="low" draggable={false} data-avatar="custom" className={`inline-block shrink-0 ${variant === "navigation" ? "" : "rounded-full bg-fg-primary/10"} ${className}`} />;
}
/** Someone's avatar, or the plain default: their initial if there is one, else a person. */
export function ProfileAvatar({ style, className, fallback, variant = "default" }: { style: Avatar | null | undefined; className?: string; fallback?: string; variant?: "default" | "navigation" }) {
  const avatar = parseAvatar(style);
  if (avatar) return <AvatarImage src={avatarSrc(avatar, variant)} className={className ?? (variant === "navigation" ? "size-6" : "size-8")} variant={variant} />;
  return <span aria-hidden="true" data-avatar="default" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-fg-primary/10 font-semibold text-fg-secondary ${className ?? "size-8"}`}>{fallback || <semanticIcons.profile className="size-1/2" />}</span>;
}
