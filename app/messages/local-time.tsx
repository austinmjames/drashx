"use client";

import { useSyncExternalStore } from "react";

const never = () => () => undefined;
/** The reader's own time zone. Until the page is live it shows only the date, so no wrong hour appears. */
export function LocalTime({ value }: { value: string }) {
  const live = useSyncExternalStore(never, () => true, () => false);
  return <time dateTime={value}>{new Intl.DateTimeFormat("en", live ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value))}</time>;
}
