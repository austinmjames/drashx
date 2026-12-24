"use client";

import { clearCommentaryDraftsOnSignOut } from "@/lib/commentary-draft";

import { LogOut, SlidersHorizontal, User, X } from "lucide-react";
import { useWorkspaceNavigation, GuardedWorkspaceLink } from "./guarded-workspace-link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { parseAvatarSelection,type AvatarSelection } from "@/lib/avatar-selection";
import { defaultAvatar } from "@/lib/avatar-options";

const itemClass =
  "flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia("(max-width: 767px)");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => true,
  );
}

/**
 * Profile, Settings, and Log out. Phones open a bottom sheet. Wider screens
 * get a menu under the avatar button.
 */
export function ProfileMenu({ fullName, avatar, rail = false, compact = false }: { fullName: string | null; avatar:AvatarSelection; rail?: boolean; compact?: boolean }) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const [railPosition, setRailPosition] = useState<{ top: number; left?: number; right?: number }>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const titleId = `${menuId}-title`;
  const [avatarOverride,setAvatarOverride]=useState<{base:string;value:AvatarSelection}|null>(null);
  const base=JSON.stringify(avatar);
  const visibleAvatar=avatarOverride?.base===base?avatarOverride.value:avatar;
  useEffect(()=>{
    const saved=(event:Event)=>{if(event instanceof CustomEvent&&event.detail&&Object.hasOwn(event.detail,"avatar"))setAvatarOverride({base,value:parseAvatarSelection(event.detail.avatar)??defaultAvatar});};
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
    // On phones the backdrop owns the complete tap; removing it on pointerdown
    // can send the following click to a link behind the sheet.
    if (!phone) document.addEventListener("pointerdown", onPointerDown);
    const previousOverflow = document.body.style.overflow;
    if (phone) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      document.body.style.overflow = previousOverflow;
      returnTo?.focus({ preventScroll: true });
    };
  }, [open, phone]);

  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const actions = (
    <div className="flex flex-col py-1">
      <GuardedWorkspaceLink href="/profile/view" className={itemClass} onNavigate={close}>
        <User className="size-4" strokeWidth={1.5} aria-hidden />
        Profile
      </GuardedWorkspaceLink>
      {!rail && <GuardedWorkspaceLink href="/settings" className={itemClass} onNavigate={close}>
        <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
        Settings
      </GuardedWorkspaceLink>}
      <form action="/auth/sign-out" method="post" onSubmit={async event => {
        event.preventDefault();const form=event.currentTarget;
        if (!await confirmWorkspaceNavigation()) return;
        clearCommentaryDraftsOnSignOut();form.submit();
      }}>
        <button type="submit" className={itemClass}>
          <LogOut className="size-4" strokeWidth={1.5} aria-hidden />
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
      style={!phone && rail ? railPosition : undefined}
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      className={
        phone
          ? "fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-md-dialog pb-[max(0.5rem,env(safe-area-inset-bottom))] text-fg-primary"
          : `${rail ? "fixed" : "absolute right-0 mt-2"} z-40 w-56 rounded-2xl bg-md-dialog ring-1 ring-border-subtle text-fg-primary`
      }
    >
      <div className={phone ? "flex items-center justify-between gap-3 px-4 pt-4 pb-2" : "sr-only"}>
        <h2 id={titleId} className="font-display text-[20px] leading-[1.35] font-semibold">
          Profile menu
        </h2>
        {phone ? (
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            aria-label="Close account menu"
            onClick={close}
          >
            <X className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
        ) : null}
      </div>
      {actions}
    </div>
  );

  return (
    <div className="relative" data-profile-menu>
      <button
        ref={triggerRef}
        type="button"
        className={rail ? "inline-flex min-h-14 w-full items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring flex-col" : "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="dialog"
        aria-label={label}
        title={rail && compact ? undefined : label}
        onClick={event => {
          if (rail && !phone && !open) {
            const anchor = event.currentTarget;
            const rect = anchor.getBoundingClientRect();
            const workspaceRail = anchor.closest("[data-project-rail]")?.getBoundingClientRect();
            const rtl = getComputedStyle(anchor).direction === "rtl";
            const top = Math.max(8, Math.min(rect.top, window.innerHeight - 168));
            setRailPosition(workspaceRail ? {
              top, ...(rtl ? {right: window.innerWidth - workspaceRail.left + 8} : {left: workspaceRail.right + 8}),
            } : {top: Math.min(rect.bottom + 8, window.innerHeight - 168), right: 8});
          }
          setOpen(current => !current);
        }}
      >
        <ProfileAvatar style={visibleAvatar} className="size-8"/>
        {rail && !compact && <span className="dx-nav-label">Account</span>}
      </button>
      {open && phone
        ? createPortal(
            <>
              <div aria-hidden="true" className="fixed inset-0 z-40 bg-inverted/40" onClick={close} />
              {panel}
            </>,
            document.body,
          )
        : null}
      {open && !phone ? rail ? createPortal(panel, document.body) : panel : null}
    </div>
  );
}
