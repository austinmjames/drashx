"use client";

export function CopyLink({ url }: { url: string }) {
  return (
    <button
      type="button"
      className="rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
      onClick={() => {
        void navigator.clipboard.writeText(url);
      }}
    >
      Copy link
    </button>
  );
}
