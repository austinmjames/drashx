"use client";

import { commentaryMoreClass, commentaryTextClass } from "@/app/components/commentary-card-frame";
import { proseDirection } from "@/lib/prose-direction";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function CommentaryBody({ children, excerpt }: { children: ReactNode; excerpt: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const limit = useRef<HTMLSpanElement>(null);
  const id = useId();
  useEffect(() => {
    const body = content.current;
    const threshold = limit.current;
    if (!body || !threshold) return;
    const measure = () => setOverflows(body.getBoundingClientRect().height > threshold.getBoundingClientRect().height + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    observer.observe(threshold);
    return () => observer.disconnect();
  }, []);
  const collapsed = overflows && !expanded;
  return <div className={`relative ${commentaryTextClass}`}>
    <span ref={limit} aria-hidden="true" className="pointer-events-none invisible absolute start-0 top-0 block h-[8lh] w-px" />
    <div id={id}>
      {collapsed && <p data-commentary-preview dir={proseDirection(excerpt)} className="wrap-anywhere line-clamp-8">{excerpt}</p>}
      <div inert={collapsed} aria-hidden={collapsed || undefined}
        className={collapsed ? "invisible absolute inset-x-0 top-0 h-0 overflow-hidden" : undefined}>
        <div ref={content} className="min-w-0 space-y-2">{children}</div>
      </div>
    </div>
    {overflows && <button type="button" aria-expanded={expanded} aria-controls={id}
      className={`mt-1 ${commentaryMoreClass}`}
      onClick={() => setExpanded(value => !value)}>
      {expanded ? "View less" : "View more"}
      {expanded ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
    </button>}
  </div>;
}
