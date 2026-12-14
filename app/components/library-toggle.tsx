"use client";

import Link from "next/link";
import { useActionState } from "react";
import { toggleLibrary } from "@/app/actions/library";
import { safeNextPath } from "@/lib/slug";

const control =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border-control px-3 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-[0.45]";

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
      return <p className="inline-flex min-h-11 items-center text-sm text-fg-secondary">In your library</p>;
    }
    const next = safeNextPath(returnPath);
    return (
      <Link href={`/login?next=${encodeURIComponent(next)}`} className={control}>
        Add to library
      </Link>
    );
  }

  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" className={control} disabled={pending} aria-disabled={pending}>
        {included ? "Remove from library" : "Add to library"}
      </button>
      {message ? (
        <p role="alert" className="text-[13px] leading-[1.5] text-fg-secondary">
          {message}
        </p>
      ) : null}
    </form>
  );
}
