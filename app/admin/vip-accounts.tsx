"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { setVip } from "@/app/actions/site-admin";
import { accountControlClass } from "@/app/components/account-fields";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { StatusNotice } from "@/app/components/status-notice";
import type { MessagePerson } from "@/lib/direct-messages";

const failed = "That did not work. Refresh and try again.";

/** Who may show the VIP badge (#647). They still choose whether it shows. */
export function VipAccounts({ people }: { people: readonly MessagePerson[] }) {
  const router = useRouter(), input = useRef<HTMLInputElement>(null), [error, setError] = useState(""), [pending, start] = useTransition();
  const change = (handle: string, vip: boolean) => {
    if (pending) return;
    setError("");
    start(async () => {
      const result = await setVip(handle, vip).catch(() => ({ error: failed } as { ok?: true; error?: string }));
      if (!result.ok) { setError(result.error ?? failed); input.current?.focus(); return; }
      showActionToast(vip ? "VIP given." : "VIP removed.");
      if (vip && input.current) input.current.value = "";
      input.current?.focus(); router.refresh();
    });
  };
  return <div className="grid min-w-0 gap-3">
    <form className="flex min-w-0 items-center gap-1" onSubmit={event => { event.preventDefault(); change(input.current!.value, true); }}>
      <input ref={input} required aria-label="Username to give VIP" aria-invalid={!!error || undefined} aria-describedby={error ? "vip-error" : undefined} placeholder="Username" maxLength={31} autoCapitalize="none" autoComplete="off" spellCheck={false} className={`${accountControlClass} min-w-0 flex-1`} />
      <button type="submit" aria-label="Give VIP" title="Give VIP" aria-disabled={pending || undefined} className={actionButtonClass("primary", true)}><Plus aria-hidden="true" className="size-5" /></button>
    </form>
    {error && <div id="vip-error"><StatusNotice tone="error">{error}</StatusNotice></div>}
    {people.length === 0 ? <p className="py-8 text-center text-sm text-fg-secondary">No VIP accounts.</p>
      : <ul className="grid min-w-0 gap-1">{people.map((person, index) => <li key={person.handle ?? index} className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl px-2 py-1">
        <ProfileAvatar style={person.avatar} fallback={(person.name ?? person.handle)?.[0]} />
        <span className="min-w-0 flex-1 text-sm wrap-anywhere">{person.name && <bdi className="block font-medium">{person.name}</bdi>}<span className={person.name ? "block text-fg-secondary" : undefined}>{person.handle ? `@${person.handle}` : "Unknown account"}</span></span>
        {person.handle && <button type="button" aria-label={`Remove VIP from @${person.handle}`} title="Remove VIP" aria-disabled={pending || undefined} onClick={() => change(person.handle!, false)} className={actionButtonClass("quiet", true)}><X aria-hidden="true" className="size-5" /></button>}
      </li>)}</ul>}
  </div>;
}
