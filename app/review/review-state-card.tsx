import { CircleCheck, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/app/components/empty-state";

/** Empty queue or no project chosen. Errors use StatusNotice instead. */
export function ReviewStateCard({ children, caughtUp = false }: { children: ReactNode; caughtUp?: boolean }) {
  return <EmptyState icon={caughtUp ? CircleCheck : Inbox}>{children}</EmptyState>;
}
