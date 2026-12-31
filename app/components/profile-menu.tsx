"use client";

import { clearCommentaryDraftsOnSignOut } from "@/lib/commentary-draft";

import { LogOut, SlidersHorizontal, UserRound } from "lucide-react";
import { useWorkspaceNavigation, GuardedWorkspaceLink } from "./guarded-workspace-link";
import { useEffect, useId, useRef, useState } from "react";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { parseAvatar,type Avatar } from "@/lib/avatar";

const itemClass =
  "flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/**
 * Profile, Settings, and Log out, under the avatar button of the site header.
 * Phones and workspaces have these in their own navigation instead.
 */
export function ProfileMenu({ fullName, avatar }: { fullName: string | null; avatar:Avatar|null }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const titleId = `${menuId}-title`;
  const [avatarOverride,setAvatarOverride]=useState<{base:string;value:Avatar|null}|null>(null);
  const base=JSON.stringify(avatar);
  const visibleAvatar=avatarOverride?.base===base?avatarOverride.value:avatar;
  useEffect(()=>{
    const saved=(event:Event)=>{if(event instanceof CustomEvent&&event.detail&&Object.hasOwn(event.detail,"avatar"))setAvatarOverride({base,value:parseAvatar(event.detail.avatar)});};
    window.addEventListener("dx-avatar-saved",saved);
    return()=>window.removeEventListener("dx-avatar-saved",saved);
  },[base]);
  const label = fullName ? `Account menu for ${fullName}` : "Account menu";

  function close() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const returnTo = triggerRef.current;
    const root = panelRef.current;
    const focusable = () =>
      root
        ? [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter(
            (element) => element.tabIndex !== -1,
          )
        : [];
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if(document.querySelector("dialog[data-dx-action-confirmation][open]"))return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if(document.querySelector("dialog[data-dx-action-confirmation][open]"))return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-profile-menu]")) return;
      close();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      returnTo?.focus({ preventScroll: true });
    };
  }, [open]);

  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const actions = (
    <div className="flex flex-col py-1">
      <GuardedWorkspaceLink href="/profile/view" className={itemClass} onNavigate={close}>
        <UserRound className="size-4" aria-hidden />
        Profile
      </GuardedWorkspaceLink>
      <GuardedWorkspaceLink href="/settings" className={itemClass} onNavigate={close}>
        <SlidersHorizontal className="size-4" aria-hidden />
        Settings
      </GuardedWorkspaceLink>
      <form action="/auth/sign-out" method="post" onSubmit={async event => {
        event.preventDefault();const form=event.currentTarget;
        if (!await confirmWorkspaceNavigation()) return;
        clearCommentaryDraftsOnSignOut();form.submit();
      }}>
        <button type="submit" className={itemClass}>
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </form>
    </div>
  );

  const panel = (
    <div
      ref={panelRef}
      id={menuId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-profile-menu
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      className="absolute end-0 z-40 mt-2 w-56 rounded-2xl bg-md-dialog text-fg-primary ring-1 ring-border-subtle"
    >
      <h2 id={titleId} className="sr-only">Profile menu</h2>
      {actions}
    </div>
  );

  return (
    <div className="relative" data-profile-menu>
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={() => setOpen(current => !current)}
      >
        <ProfileAvatar style={visibleAvatar} variant="navigation"/>
      </button>
      {open ? panel : null}
    </div>
  );
}
