"use client";

import { StatusNotice } from "@/app/components/status-notice";
import { Check, LibraryBig, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { toggleLibrary } from "@/app/actions/library";
import { safeNextPath } from "@/lib/slug";

const control =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface border border-border-control px-3 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-[0.45]";

export function LibraryToggle({
  target,
  slug,
  included,
  signedIn,
  returnPath,
}: {
  target: "category" | "book";
  slug: string;
  included: boolean;
  signedIn: boolean;
  returnPath: string;
}) {
  const [message, action, pending] = useActionState(toggleLibrary, null);
  if (!signedIn) {
    if (included) {
      return <p className="inline-flex min-h-11 items-center gap-2 text-sm text-fg-secondary-elevated"><Check aria-hidden="true" className="size-4" /> In your library</p>;
    }
    const next = safeNextPath(returnPath);
    return (
      <Link href={`/login?next=${encodeURIComponent(next)}`} className={control}>
        <LibraryBig aria-hidden="true" className="size-4" /> Add to library
      </Link>
    );
  }

  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" className={control} disabled={pending} aria-disabled={pending}>
        {included ? <Minus aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
        {included ? "Remove from library" : "Add to library"}
      </button>
      {message ? (
        <StatusNotice tone="error">{message}</StatusNotice>
      ) : null}
    </form>
  );
}
