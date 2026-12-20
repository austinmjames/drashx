"use client";

import type { ReactNode } from "react";

// An invalid field in a collapsed section must be visible for the browser to
// focus it and show its native validation message.
export function ProfileForm({ action, children }: {
  action: (data: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  return <form action={action} id="profile-editor" className="grid min-w-0 gap-4 scroll-mt-28"
    onInvalidCapture={event => {
      if (!(event.target instanceof HTMLElement)) return;
      let section = event.target.closest("details");
      while (section) {
        section.open = true;
        section = section.parentElement?.closest("details") ?? null;
      }
    }}>{children}</form>;
}
