"use client";

import { Check, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setReportClosed } from "@/app/actions/site-admin";
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";

export function ReportStateButton({ report, closed }: { report: number; closed: boolean }) {
  const router = useRouter(), [error, setError] = useState(""), [pending, start] = useTransition(), Icon = closed ? Undo2 : Check;
  return <>
    <button type="button" aria-disabled={pending || undefined} aria-busy={pending} className={actionButtonClass("tonal")} onClick={() => { if (pending) return; setError(""); start(async () => {
      const result = await setReportClosed(report, !closed).catch(() => ({ error: "That did not work. Refresh and try again." } as { ok?: true; error?: string }));
      if (!result.ok) { setError(result.error ?? "That did not work. Refresh and try again."); return; }
      showActionToast(closed ? "Report reopened." : "Report closed.");
      // This report leaves the list, so keyboard focus goes to the list heading.
      document.getElementById("message-reports-heading")?.focus(); router.refresh();
    }); }}><ButtonProgress pending={pending}><Icon className="size-4" aria-hidden="true" />{closed ? "Reopen" : "Close"}<span className="sr-only"> report</span></ButtonProgress></button>
    <span role="status" className="sr-only">{pending ? closed ? "Reopening report…" : "Closing report…" : ""}</span>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </>;
}
