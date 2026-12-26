"use client";

import { useEffect,useRef,useState,useTransition,type FormEvent,type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { announceTranslationCoverage } from "@/lib/reader-coverage";
import { useCommentaryRefresh } from "./commentary-refresh";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { useActionConfirmation, type ActionConfirmation } from "@/app/components/action-confirmation";
import { PendingIndicator } from "@/app/components/pending-indicator";
import type { StudioResult } from "./studio-actions";

export type StudioAction = (data: FormData) => Promise<StudioResult>;

export function StudioActionForm({ action, children, confirm, reset = false, closeOnSave = false, className, onSaved, onPendingChange }: {
  action: StudioAction; children: ReactNode; confirm?: string | ActionConfirmation; reset?: boolean; closeOnSave?: boolean; className?: string; onSaved?: () => void; onPendingChange?: (pending:boolean)=>void;
}) {
  const [state, setState] = useState<StudioResult>();
  const [pending, transition] = useTransition();
  const running=useRef(false);
  const [pendingLabel,setPendingLabel]=useState("Working…");
  useEffect(()=>onPendingChange?.(pending),[pending,onPendingChange]);
  const router = useRouter();
  const refreshCommentary = useCommentaryRefresh();
  const confirmation=useActionConfirmation();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(pending||running.current)return;
    const form = event.currentTarget;
    const data = new FormData(form);
    // After scrolling into another chapter, a page refresh would replace this reader and close the panel.
    const openedPath = form.closest<HTMLElement>("[data-opened-path]")?.dataset.openedPath;
    if (openedPath && openedPath !== window.location.pathname) data.set("inPlace", "1");
    if (confirm && !await confirmation.confirm(typeof confirm!=="string"?confirm:{title:confirm,description:"This changes the saved content. You cannot undo this action.",action:confirm.startsWith("Delete")?"Delete reply":"Reset translation",destructive:true},(event.nativeEvent as SubmitEvent).submitter as HTMLElement|null)) return;
    if(running.current||!form.isConnected)return;
    running.current=true;
    const op=String(data.get("op")??"");
    setPendingLabel(op==="delete-reply"?"Deleting reply…":op==="reset-translation"?"Resetting translation…":op==="resolve-reply"?"Updating reply…":"Saving…");
    setState(undefined);
    transition(async () => {
      try {
        const result = await action(data);
        if (result.ok) {
          announceTranslationCoverage(result.translationCoverage);
          if (reset) form.reset();
          if (closeOnSave) { const details = form.closest("details"); details?.removeAttribute("open"); focusInCommentaryPane(details?.querySelector("summary") ?? null); }
          onSaved?.();
          showActionToast(result.message);
          if (refreshCommentary) {
            await refreshCommentary(result.pageRefreshed).catch(() => showActionToast("Saved. Reload this page to refresh the commentary.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } }));
          } else router.refresh();
        } else setState(result);
      } catch { setState({ ok: false, message: "The change could not be saved. Try again." }); }
      finally{running.current=false;}
    });
  }
  return <form onSubmit={submit} data-dx-studio-action className={`relative ${className??""}`}>
    <fieldset disabled={pending} aria-busy={pending||undefined} className="grid min-w-0 gap-2">{children}</fieldset>
    <PendingIndicator active={pending} label={pendingLabel} className="pointer-events-none absolute end-0 top-0 z-10"/>
    {state && !state.ok && <div className="mt-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
    {confirmation.confirmationDialog}
  </form>;
}
