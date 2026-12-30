"use client";

import { Lightbulb } from "lucide-react";
import { showActionToast } from "@/app/components/action-toast";
import { resetTips } from "@/lib/screen-tips";

export function ResetTips() {
  return <button type="button" onClick={() => { resetTips(); showActionToast("Tips will show again on each screen."); }} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Lightbulb className="size-4 shrink-0 text-fg-secondary" aria-hidden="true" /><span className="flex-1">Reset screen tips</span></button>;
}
