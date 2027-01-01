"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { semanticIcons } from "@/app/components/semantic-icons";
import { Switch } from "@/app/components/switch";
import { notificationsHref, notificationTab, notificationTypes, type NotificationQuery, type NotificationType } from "@/lib/notifications";

type Choice = { value: string; label: string };
const typeNames: Record<NotificationType, string> = { reply: "Replies", mention: "Mentions", update: "Project updates", comment: "Comments", status: "Status updates" };
const any = "";

/** The tab's one everyday switch, and a filter sheet for everything else. Each choice shows at once and updates the list behind;
 * the address and the server's answer stay the source of truth. */
export function NotificationFilters({ query, people, projects, statusAvailable, resolvedFilter }: { query: NotificationQuery; people: Choice[]; projects: Choice[]; statusAvailable: boolean; resolvedFilter: boolean }) {
  const router = useRouter(), [pending, start] = useTransition(), [shown, show] = useOptimistic(query), [open, setOpen] = useState(false);
  const change = (next: Partial<NotificationQuery>) => start(() => { const wanted = { ...shown, ...next }; show(wanted); router.push(notificationsHref(wanted), { scroll: false }); });
  const social = shown.tab === "social", used = [shown.person, shown.only, shown.type, !social && shown.unread, shown.attention, shown.resolved].filter(Boolean).length, label = used ? `Filter notifications, ${used} on` : "Filter notifications";
  const { filter: Filter } = semanticIcons;
  const pick = (name: string, everything: string, value: string | undefined, options: Choice[], set: (value: string | undefined) => void) => <div className="grid gap-1"><span aria-hidden="true" className="text-sm font-medium">{name}</span>
    <SelectMenu label={name} fullWidth oneLine value={options.some(option => option.value === value) ? value! : any} options={[{ value: any, label: everything }, ...options]} onChange={next => set(next || undefined)} /></div>;
  return <div aria-busy={pending || undefined} className="flex items-center justify-between gap-3">
    {social ? <Switch label="Unread only" checked={!!shown.unread} onChange={unread => change({ unread })} />
      : shown.project ? <Switch label="Current project only" checked={shown.scope === "project"} onChange={current => change({ scope: current ? "project" : "all", only: undefined, person: undefined })} /> : <span />}
    <button type="button" aria-haspopup="dialog" aria-label={label} title="Filter notifications" onClick={() => setOpen(true)} className={actionButtonClass("quiet", true)}>
      <Filter aria-hidden="true" className="size-5" />
      {used > 0 && <span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">{used}</span>}
    </button>
    <span role="status" className="sr-only">{pending ? "Updating notifications…" : ""}</span>
    {open && <ModalDialog title="Filter" sheet closeLabel="Close" onClose={() => setOpen(false)}>
      <div className="grid gap-3 pb-2">
        {pick("Person", "Everyone", shown.person, people, person => change({ person }))}
        {shown.scope === "all" && projects.length > 1 && pick("Project", "All projects", shown.only?.toString(), projects, only => change({ only: only ? Number(only) : undefined }))}
        {pick("Type", "All types", shown.type, notificationTypes.filter(value => notificationTab(value) === shown.tab && (value !== "status" || statusAvailable)).map(value => ({ value, label: typeNames[value] })), type => change({ type: type as NotificationType | undefined }))}
        {!social && <><Switch label="Needs attention" checked={shown.attention} onChange={attention => change({ attention, resolved: undefined })} />
          {(resolvedFilter || shown.resolved) && <Switch label="Resolved only" checked={!!shown.resolved} onChange={resolved => change({ resolved: resolved || undefined, attention: false })} />}
          <Switch label="Unread only" checked={!!shown.unread} onChange={unread => change({ unread })} /></>}
        {used > 0 && <button type="button" onClick={() => change({ person: undefined, only: undefined, type: undefined, attention: false, resolved: undefined, ...(social ? {} : { unread: undefined }) })} className={`${actionButtonClass("quiet")} justify-self-start -ms-2`}>Clear filters</button>}
      </div>
    </ModalDialog>}
  </div>;
}
