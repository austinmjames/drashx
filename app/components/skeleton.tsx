"use client";

import { useEffect, useState } from "react";

/** Layout-matched placeholder. The tint waits 150ms so a fast response does not flash. */
export function Skeleton({ className = "" }: { className?: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`rounded-md ${visible ? "bg-foreground/10 motion-safe:animate-pulse" : ""} ${className}`}
    />
  );
}
