"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { actionButtonClass } from "./action-button";

function Button({ busy, onClick }: { busy?: boolean; onClick: () => void }) {
  return <button type="button" className={actionButtonClass("quiet") + " min-h-11 shrink-0 px-3"} aria-disabled={busy || undefined} aria-busy={busy || undefined} onClick={() => { if (!busy) onClick(); }}>
    <ButtonProgress pending={Boolean(busy)}><RotateCcw aria-hidden="true" className="size-4 shrink-0" />Try again</ButtonProgress>
  </button>;
}

function ReloadButton() {
  const router = useRouter(), [busy, start] = useTransition();
  return <Button busy={busy} onClick={() => start(() => router.refresh())} />;
}

/** Repeats a failed load. Without `onRetry` it asks the server for this page again, keeping what is typed on it. */
export function RetryButton({ onRetry, busy }: { onRetry?: () => void; busy?: boolean }) {
  return onRetry ? <Button busy={busy} onClick={onRetry} /> : <ReloadButton />;
}
