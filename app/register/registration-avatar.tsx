"use client";

import { Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { AvatarMaker, warmAvatarMaker } from "@/app/profile/avatar-maker";
import type { Avatar } from "@/lib/avatar";

export function RegistrationAvatar({ disabled = false }: { disabled?: boolean }) {
  const [avatar, setAvatar] = useState<Avatar | null>(null), [open, setOpen] = useState(false), trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); };
  return <div className="flex min-w-0 items-center gap-3">
    <button ref={trigger} type="button" onPointerEnter={warmAvatarMaker} onFocus={warmAvatarMaker} disabled={disabled} aria-label={avatar ? "Edit avatar" : "Create avatar"} title={avatar ? "Edit avatar" : "Create avatar"} onClick={() => setOpen(true)} className="relative inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
      <ProfileAvatar style={avatar} className="size-14" />
      <span className="absolute -bottom-1 -end-1 grid size-6 place-items-center rounded-full border-2 border-surface bg-md-surface-high text-fg-primary"><Pencil aria-hidden="true" className="size-3" /></span>
    </button>
    <p className="text-sm">Avatar <span className="text-fg-secondary">(optional)</span></p>
    <input type="hidden" name="registration_avatar" value={avatar ? JSON.stringify(avatar) : ""} />
    {open && <AvatarMaker initial={avatar} onClose={close} onSave={next => { setAvatar(next); close(); }} />}
  </div>;
}
