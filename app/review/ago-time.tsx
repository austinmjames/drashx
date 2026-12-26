"use client";

import { useSyncExternalStore } from "react";
import { timeAgo } from "@/lib/notifications";

const never = () => () => {};
/** How long ago, with the exact time on hover. Days follow the reader's own clock once the page is ready. */
export function AgoTime({ iso, now }: { iso: string; now: number }) {
  const zone = useSyncExternalStore(never, () => undefined, () => "UTC");
  return <time dateTime={iso} title={new Date(iso).toLocaleString("en", { dateStyle: "full", timeStyle: "short", timeZone: zone })}>{timeAgo(iso, now, zone)}</time>;
}
