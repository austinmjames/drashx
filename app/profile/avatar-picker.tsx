"use client";

import { Pencil } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { showActionToast } from "@/app/components/action-toast";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import type { Avatar } from "@/lib/avatar";
import { saveAvatarChoice } from "./actions";

/** The artwork loads only for people who open the maker. */
const loadBuilder = () => import("@/app/profile/avatar-builder").then(module => module.AvatarBuilder);
const AvatarBuilder = dynamic(loadBuilder, { ssr: false });

/** One avatar, public everywhere the person's name is shown. It saves on its own, apart from the profile form. */
export function AvatarPicker({ initial, available, revision }: { initial: Avatar | null; available: boolean; revision: string }) {
  const [avatar, setAvatar] = useState(initial), [open, setOpen] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null), root = useRef<HTMLDivElement>(null), hidden = useRef<HTMLInputElement>(null), busy = useRef(false), current = useRef(revision);
  useEffect(() => { hidden.current?.dispatchEvent(new Event("dx-select-value-change", { bubbles: true })); }, [avatar]);
  const close = () => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); };
  async function save(next: Avatar | null) {
    if (busy.current) return;
    busy.current = true; setPending(true); setError("");
    try {
      // The new revision lets the rest of the profile form keep its unsaved changes.
      const result = await saveAvatarChoice(next, current.current);
      if (!result.ok) { setError(result.message); return; }
      current.current = result.revision; setAvatar(next);
      root.current?.dispatchEvent(new CustomEvent("dx-avatar-saved", { bubbles: true, detail: { revision: result.revision, avatar: next } }));
      close(); requestAnimationFrame(() => showActionToast("Avatar saved.", "success", { durationMs: 5000 }));
    } catch { setError("The avatar could not be saved. Your previous avatar is unchanged."); }
    finally { busy.current = false; setPending(false); }
  }
  return <div ref={root} className="shrink-0">
    {/* For the live preview only. The profile form never saves these. */}
    <input ref={hidden} type="hidden" name="avatar_preview_present" form="profile-editor" value="1" />
    <input type="hidden" name="avatar_preview_style" form="profile-editor" value={JSON.stringify(avatar)} />
    <button ref={trigger} type="button" onPointerEnter={() => void loadBuilder()} onFocus={() => void loadBuilder()} aria-label="Edit avatar" title="Edit avatar" disabled={!available} onClick={() => { setError(""); setOpen(true); }} className="relative mt-1 inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
      <ProfileAvatar style={avatar} className="size-20 sm:size-24" />
      {available && <span className="absolute bottom-0 end-0 grid size-7 place-items-center rounded-full border-2 border-surface bg-md-surface-high text-fg-primary"><Pencil aria-hidden="true" className="size-3.5" /></span>}
    </button>
    {open && <AvatarBuilder initial={avatar} saving={pending} error={error} onSave={next => void save(next)} onClose={close} />}
  </div>;
}
