"use client";

import { StatusLine } from "@/app/components/status-line";
import { ChevronDown, Target } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { parseWritingGoal, writingGoalKey, type WritingGoalScope } from "@/lib/writing-goal";

const goalChanged = "drashx-writing-goal-changed";
const number = new Intl.NumberFormat("en");

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(goalChanged, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(goalChanged, notify);
  };
}
function read(key: string) {
  try { return parseWritingGoal(window.localStorage.getItem(key)); }
  catch { return null; }
}

export function WritingGoal({ scope, count }: { scope: WritingGoalScope; count: number }) {
  const key = writingGoalKey(scope);
  const target = useSyncExternalStore(subscribe, () => read(key), () => null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const help = useId();
  const errorId = useId();
  function save(next: string | null) {
    const valid = parseWritingGoal(next);
    if (next !== null && valid === null) {
      setError("Enter a whole number from 1 to 100,000.");
      return;
    }
    try {
      if (valid === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, String(valid));
    } catch {
      setError("This browser isn’t allowing DrashX to save your goal.");
      return;
    }
    window.dispatchEvent(new Event(goalChanged));
    if (details.current) details.current.open = false;
    summary.current?.focus();
    setError("");
  }
  const countLabel = target === null
    ? `${number.format(count)} ${count === 1 ? "word" : "words"}`
    : `${number.format(count)} / ${number.format(target)} words`;
  return <div className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0">
      <span data-writing-word-count className="text-sm tabular-nums text-fg-secondary">{countLabel}</span>
      {target !== null && count >= target && <span className="text-sm font-medium text-fg-secondary">Goal reached</span>}
      <details ref={details} className="group min-w-0" onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.open = false;
        summary.current?.focus();
      }}>
        <summary ref={summary} onClick={() => {
          if (!details.current?.open) { setValue(target?.toString() ?? ""); setError(""); }
        }} className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none px-3 [&::-webkit-details-marker]:hidden`}>
          <Target aria-hidden="true" className="size-4" /> Writing goal
          <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
        </summary>
        <div className="my-1 grid min-w-0 gap-2 rounded-xl bg-surface-elevated p-3">
          <label className="grid gap-1 text-sm font-medium">
            Target words per {scope.kind === "article" ? "article" : "commentary note"}
            <input type="text" inputMode="numeric" maxLength={6} value={value} className={accountControlClass}
              aria-invalid={Boolean(error)} aria-describedby={error ? `${help} ${errorId}` : help}
              onChange={event => { event.stopPropagation(); setValue(event.target.value); setError(""); }}
              onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); save(value); } }} />
          </label>
          <p id={help} className="text-sm text-fg-secondary">Only you see this goal. It stays in this browser for this project.</p>
          {error && <StatusLine error id={errorId}>{error}</StatusLine>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={accountSecondaryButtonClass} onClick={() => save(value)}>Set goal</button>
            {target !== null && <button type="button" className={accountSecondaryButtonClass} onClick={() => save(null)}>Clear goal</button>}
          </div>
        </div>
      </details>
    </div>
  </div>;
}
