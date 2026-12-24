import Link from "next/link";
import { semanticIcons } from "@/app/components/semantic-icons";
import { actionButtonClass } from "@/app/components/action-button";

export function MessagesLink({ unread }: { unread: number }) {
  const Icon = semanticIcons.messages;
  return <Link prefetch={false} href="/messages" title="Messages" aria-label={unread ? `Messages, ${unread} unread` : "Messages"} className={`${actionButtonClass("quiet", true)} relative`}>
    <Icon className="size-5" aria-hidden="true" />
    {unread > 0 && <span aria-hidden="true" className="absolute end-0 top-0 min-w-5 rounded-full bg-md-primary px-1 text-center text-xs text-md-on-primary">{unread > 99 ? "99+" : unread}</span>}
  </Link>;
}
