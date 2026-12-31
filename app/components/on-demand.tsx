"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { actionButtonClass } from "./action-button";
import { StatusNotice } from "./status-notice";

/**
 * A large part that downloads when someone is about to use it, not with the page.
 * `warm` starts the download early; `Part` shows the fallback, then the part, or a notice with Try again.
 */
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>, failure: string) {
  let ready: ComponentType<P> | undefined, request: Promise<ComponentType<P>> | undefined;
  function start(): Promise<ComponentType<P>> {
    return request ??= load().then(part => (ready = part), error => { request = undefined; throw error; });
  }
  const warm = () => { void start().catch(() => {}); };
  function Part({ fallback, onLeave, frame = content => content, ...part }: P & { fallback: ReactNode; /** Wraps the fallback and any failure, for a part that is its own window. */ frame?: (content: ReactNode) => ReactNode; /** Offers Cancel beside a failure. */ onLeave?: () => void }) {
    const [Loaded, setLoaded] = useState<ComponentType<P> | undefined>(() => ready);
    const [attempt, setAttempt] = useState(0), [failed, setFailed] = useState(-1);
    useEffect(() => {
      if (Loaded) return;
      let current = true;
      start().then(next => { if (current) setLoaded(() => next); }, () => { if (current) setFailed(attempt); });
      return () => { current = false; };
    }, [Loaded, attempt]);
    if (Loaded) return <Loaded {...part as unknown as P} />;
    if (failed >= 0) return frame(<div className="grid min-w-0 justify-items-start gap-2"><StatusNotice tone="error" retry={() => setAttempt(value => value + 1)} retrying={failed !== attempt}>{failure}</StatusNotice>
      {onLeave && <button type="button" data-studio-cancel className={actionButtonClass("quiet")} onClick={onLeave}>Cancel</button>}</div>);
    return frame(fallback);
  }
  return { warm, Part };
}

/** Starts a download at the person's first tap, click or key, or at once when they have already used the page. */
export function useWarmOnUse(warm: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    if (navigator.userActivation?.hasBeenActive) { warm(); return; }
    const events = ["pointerdown", "keydown"] as const, stop = () => events.forEach(name => window.removeEventListener(name, begin, true));
    function begin() { stop(); warm(); }
    events.forEach(name => window.addEventListener(name, begin, { capture: true, passive: true }));
    return stop;
  }, [warm, enabled]);
}
