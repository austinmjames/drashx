import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const variants = {
  error: { icon: CircleAlert, color: "text-status-error", label: "Error", role: "alert" },
  success: { icon: CircleCheck, color: "text-status-confirm", label: "Success", role: "status" },
  warning: { icon: TriangleAlert, color: "text-status-warning", label: "Warning", role: "status" },
} as const;

export function StatusNotice({ tone, children }: { tone: keyof typeof variants; children: ReactNode }) {
  const { icon: Icon, color, label, role } = variants[tone];
  return (
    <div role={role} className="flex items-start gap-3 rounded-2xl border border-border-control bg-surface px-4 py-3 text-sm leading-5 text-fg-primary">
      <Icon aria-hidden="true" strokeWidth={1.5} className={`mt-0.5 size-4 shrink-0 ${color}`} />
      <div className="min-w-0">
        <p className="font-semibold">{label}</p>
        <p className="mt-1 wrap-anywhere">{children}</p>
      </div>
    </div>
  );
}
