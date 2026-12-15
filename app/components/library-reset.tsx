"use client";

import { StatusNotice } from "@/app/components/status-notice";

import { useState } from "react";
import { keepLibrary, resetLibraryToReligion } from "@/app/actions/library";

const control =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border-control px-3 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-[0.45]";

export function LibraryReset({ religion }: { religion: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setPending(true);
    setMessage(null);
    const result = await action();
    setPending(false);
    if (!result.ok) setMessage(result.error);
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border-control p-4">
      <p className="text-sm leading-6 text-fg-primary">
        Your religion is now {religion}. Reset library to that default?
      </p>
      <p className="text-[13px] leading-[1.5] text-fg-secondary">
        Books you added or hid stay until you reset.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={control}
          disabled={pending}
          aria-disabled={pending}
          onClick={() => void run(resetLibraryToReligion)}
        >
          Reset library
        </button>
        <button
          type="button"
          className={control}
          disabled={pending}
          aria-disabled={pending}
          onClick={() => void run(keepLibrary)}
        >
          Keep library
        </button>
      </div>
      {message ? (
        <StatusNotice tone="error">{message}</StatusNotice>
      ) : null}
    </section>
  );
}
