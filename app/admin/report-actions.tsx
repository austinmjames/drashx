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
    <button type="button" disabled={pending} aria-busy={pending || undefined} className={actionButtonClass("tonal")} onClick={() => { setError(""); start(async () => {
      const result = await setReportClosed(report, !closed).catch(() => ({ error: "That did not work. Refresh and try again." } as { ok?: true; error?: string }));
      if (!result.ok) { setError(result.error ?? "That did not work. Refresh and try again."); return; }
      showActionToast(closed ? "Report reopened." : "Report closed."); router.refresh();
    }); }}><ButtonProgress pending={pending}><Icon className="size-4" aria-hidden="true" />{closed ? "Reopen" : "Close"}<span className="sr-only"> report</span></ButtonProgress></button>
    <span role="status" aria-atomic="true" className="sr-only">{pending ? (closed ? "Reopening report…" : "Closing report…") : ""}</span>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </>;
}
