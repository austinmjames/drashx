"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteSavedWork } from "@/app/actions/work-import";
import { actionButtonClass } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import type { ImportSource } from "@/lib/work-import";

/** Always available for your own saved copy, with or without Pro. */
export function DeleteSavedCopy({ source, onDeleted, onError }: { source: ImportSource; onDeleted?: () => void; onError?: (message: string) => void }) {
  const router = useRouter(), { confirm, confirmationDialog } = useActionConfirmation();
  return <><button type="button" aria-label={`Delete saved copy of ${source.title}`} title="Delete saved copy" className={actionButtonClass("quiet", true)} onClick={async event => {
    if (!await confirm({ title: `Delete your saved copy of ${source.title}?`, description: "This cannot be undone. You are no longer in that project.", action: "Delete saved copy", destructive: true }, event.currentTarget)) return;
    const answer = await deleteSavedWork(source.source).catch(() => ({ error: "The saved copy was not deleted.", ok: undefined }));
    if (answer.ok) { onDeleted?.(); showActionToast("Saved copy deleted."); router.refresh(); }
    else if (onError) onError(answer.error ?? "The saved copy was not deleted.");
    else showActionToast("The saved copy was not deleted.", "error");
  }}><Trash2 className="size-5" aria-hidden="true" /></button>{confirmationDialog}</>;
}
