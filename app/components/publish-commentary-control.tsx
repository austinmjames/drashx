"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { showActionToast } from "@/app/components/action-toast";
import type { PublishResult } from "@/app/projects/[slug]/commentary/[book]/[chapter]/publish-actions";

export function PublishCommentaryControl({ published, publish, unpublish, noun }: {
  published: boolean;
  publish: () => Promise<PublishResult>;
  unpublish: () => Promise<PublishResult>;
  noun: "commentary" | "introduction";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  function run(kind: "publish" | "unpublish") {
    const message = kind === "publish"
      ? `This makes this ${noun} publicly viewable at its link.`
      : `Unpublish this ${noun}? The public page will stop opening.`;
    if (!window.confirm(message)) return;
    setError("");
    start(async () => {
      const result = kind === "publish" ? await publish() : await unpublish();
      if (result.error) setError(result.error);
      else {
        showActionToast(kind === "publish" ? "Public page published." : "Public page unpublished.");
        router.refresh();
      }
    });
  }
  return <div className="grid gap-1">
    <button type="button" className={`${accountSecondaryButtonClass} w-fit`} disabled={pending} onClick={() => run(published ? "unpublish" : "publish")}>
      {published ? `Unpublish ${noun}` : `Publish ${noun}`}
    </button>
    {published && <button type="button" className="min-h-11 w-fit text-sm font-medium text-md-primary" disabled={pending} onClick={() => run("publish")}>Update public page</button>}
    {error && <p className="text-sm text-status-error" role="alert">{error}</p>}
  </div>;
}
