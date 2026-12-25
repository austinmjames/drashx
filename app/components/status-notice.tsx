import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { RetryButton } from "./retry-button";

const variants = {
  error: { icon: CircleAlert, color: "text-status-error", label: "Error", role: "alert" },
  success: { icon: CircleCheck, color: "text-status-confirm", label: "Success", role: "status" },
  warning: { icon: TriangleAlert, color: "text-status-warning", label: "Warning", role: "status" },
} as const;

/** `retry` adds a Try again button: `true` loads the page again, or pass what to repeat. */
export function StatusNotice({ tone, children, retry, retrying }: { tone: keyof typeof variants; children: ReactNode; retry?: true | (() => void); retrying?: boolean }) {
  const { icon: Icon, color, label, role } = variants[tone];
  return (
    <div role={role} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-md-surface-container px-4 py-3 text-sm leading-5 text-fg-primary">
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 self-start ${color}`} />
      <div className="min-w-0 flex-1 basis-40 wrap-anywhere"><span className="sr-only">{label}: </span>{children}</div>
      {retry && <RetryButton onRetry={retry === true ? undefined : retry} busy={retrying} />}
    </div>
  );
}
