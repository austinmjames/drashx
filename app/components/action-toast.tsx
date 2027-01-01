"use client";

import { CircleCheck, CircleAlert, X } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export type ActionToastAction = { label: string; onClick: () => void };
export type ActionToastOptions = {
  /** Auto-dismiss delay in milliseconds. Pass `null` (or `0`) to keep visible until dismissed. */
  durationMs?: number | null;
  /** Real revision-aware or recovery action (e.g. Undo, Retry, Reload). Never decorative. */
  action?: ActionToastAction;
  /** Show an explicit dismiss button. Defaults to `true` for errors, persistent notices, and actionable toasts. */
  dismissible?: boolean;
};

type Toast = {
  id: number;
  message: string;
  tone: "success" | "error";
  target: HTMLDialogElement | null;
  action?: ActionToastAction;
  dismissible: boolean;
  durationMs: number | null;
};

const DEFAULT_SUCCESS_DURATION_MS = 3200;
const ACTIONABLE_SUCCESS_DURATION_MS = 6000;
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let toast: Toast | null = null;
let nextToastId = 1;
let timer: number | undefined;
let timerStartedAt: number | null = null;
let remainingMs: number | null = null;
let isHovered = false;
let isFocused = false;
let previousFocusTarget: HTMLElement | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const getToast = () => toast;
const getServerToast = () => null;
const notify = () => listeners.forEach(listener => listener());

function clearTimer() {
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
  timerStartedAt = null;
}

function startTimer(ms: number) {
  clearTimer();
  remainingMs = ms;
  timerStartedAt = Date.now();
  timer = window.setTimeout(() => {
    clearTimer();
    remainingMs = null;
    isHovered = false;
    isFocused = false;
    previousFocusTarget = null;
    toast = null;
    notify();
  }, ms);
}

function syncTimerHold() {
  if (!toast || remainingMs === null) return;
  if (isHovered || isFocused) {
    pauseActionToastTimer();
  } else {
    resumeActionToastTimer();
  }
}

function isInsideToast(node: EventTarget | Node | null): boolean {
  if (!node || typeof (node as Element).closest !== "function") return false;
  return Boolean((node as Element).closest("[data-action-toast]"));
}

function isUsableDialogFocusTarget(candidate: HTMLElement | null, dialog: HTMLDialogElement): candidate is HTMLElement {
  if (!candidate || !candidate.isConnected) return false;
  if (typeof dialog.contains === "function" && !dialog.contains(candidate)) return false;
  if (isInsideToast(candidate)) return false;
  if ((candidate as HTMLButtonElement).disabled) return false;
  return typeof candidate.focus === "function";
}

export function captureToastReturnFocus(candidate: EventTarget | Node | null, dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  const el = candidate as HTMLElement | null;
  if (isUsableDialogFocusTarget(el, dialog)) {
    previousFocusTarget = el;
  }
}

export function findDialogFocusFallback(dialog: HTMLDialogElement): HTMLElement | null {
  if (isUsableDialogFocusTarget(previousFocusTarget, dialog)) {
    return previousFocusTarget;
  }
  if (typeof dialog.querySelectorAll === "function") {
    const candidates = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
    for (const candidate of candidates) {
      if (isUsableDialogFocusTarget(candidate, dialog)) return candidate;
    }
  }
  return typeof dialog.focus === "function" ? dialog : null;
}

/**
 * Default persistence policy (issue 432):
 * - Errors stay visible until dismissed or resolved.
 * - Actionable success notices (e.g. Undo) stay longer (6s).
 * - Plain transient success confirmations stay brief (3.2s).
 */
export function resolveToastDurationMs(
  tone: Toast["tone"],
  hasAction: boolean,
  explicitDurationMs?: number | null,
): number | null {
  if (explicitDurationMs !== undefined) {
    return explicitDurationMs === null || explicitDurationMs <= 0 ? null : explicitDurationMs;
  }
  if (tone === "error") return null;
  return hasAction ? ACTIONABLE_SUCCESS_DURATION_MS : DEFAULT_SUCCESS_DURATION_MS;
}

export function getActionToastSnapshot(): Toast | null {
  return toast;
}

export function getActionToastHoldState() {
  return { isHovered, isFocused, remainingMs };
}

export function dismissActionToast() {
  clearTimer();
  remainingMs = null;
  isHovered = false;
  isFocused = false;
  previousFocusTarget = null;
  if (!toast) return;
  toast = null;
  notify();
}

/** Take back one notice that no longer applies, leaving any newer notice alone. */
export function withdrawActionToast(id: number | null) {
  if (id !== null && toast?.id === id) dismissActionToast();
}

export function dismissActionToastFromEscape(
  event?: { preventDefault?: () => void; stopPropagation?: () => void },
  dialogOverride?: HTMLDialogElement | null,
) {
  const current = toast;
  if (!current || !(current.action || current.dismissible)) return false;
  event?.preventDefault?.();
  event?.stopPropagation?.();
  const dialog =
    dialogOverride && dialogOverride.isConnected && dialogOverride.open
      ? dialogOverride
      : current.target && current.target.isConnected && current.target.open
        ? current.target
        : null;
  const restoreTarget = dialog ? findDialogFocusFallback(dialog) : null;
  dismissActionToast();
  restoreTarget?.focus();
  return true;
}

export function pauseActionToastTimer() {
  if (timer === undefined || timerStartedAt === null || remainingMs === null) return;
  const elapsed = Math.max(0, Date.now() - timerStartedAt);
  remainingMs = Math.max(0, remainingMs - elapsed);
  clearTimer();
}

export function resumeActionToastTimer() {
  if (!toast || timer !== undefined || remainingMs === null) return;
  if (isHovered || isFocused) return;
  startTimer(remainingMs);
}

export function setActionToastHovered(hovered: boolean) {
  isHovered = hovered;
  syncTimerHold();
}

export function setActionToastFocused(focused: boolean) {
  isFocused = focused;
  syncTimerHold();
}

export function triggerActionToastAction() {
  const action = toast?.action;
  if (!action) return;
  // Clear first so a synchronous follow-up toast from the callback is never wiped out.
  dismissActionToast();
  action.onClick();
}

/** A native dialog is in the browser's top layer; put its feedback there too.
 * Returns the notice's id, so a caller whose notice goes stale can withdraw it. */
export function showActionToast(
  message: string,
  tone: Toast["tone"] = "success",
  options: ActionToastOptions = {},
): number | null {
  if (!message) return null;
  const target = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1) ?? null;
  const durationMs = resolveToastDurationMs(tone, Boolean(options.action), options.durationMs);
  const dismissible = options.dismissible ?? (tone === "error" || Boolean(options.action) || durationMs === null);
  clearTimer();
  remainingMs = null;
  isHovered = false;
  isFocused = false;
  previousFocusTarget = null;
  if (target) {
    captureToastReturnFocus(document.activeElement ?? null, target);
  }
  toast = {
    id: nextToastId++,
    message,
    tone,
    target,
    action: options.action,
    dismissible,
    durationMs,
  };
  const id = toast.id;
  if (durationMs !== null) startTimer(durationMs);
  notify();
  return id;
}

export function ActionToastViewport() {
  const current = useSyncExternalStore(subscribe, getToast, getServerToast);
  const inDialog = Boolean(current?.target?.isConnected && current.target.open);
  const dialog = inDialog ? current!.target! : null;
  const interactive = Boolean(current && (current.action || current.dismissible));

  // Pressing Escape inside a top-layer <dialog> fires a native `cancel` event on the dialog.
  // Intercept it in capture phase while an interactive toast is open so only the toast closes.
  useEffect(() => {
    if (!dialog || !interactive) return;
    const onDialogCancel = (event: Event) => {
      dismissActionToastFromEscape(event, dialog);
    };
    dialog.addEventListener("cancel", onDialogCancel, true);
    return () => {
      dialog.removeEventListener("cancel", onDialogCancel, true);
    };
  }, [dialog, interactive]);

  if (!current) return null;
  const Icon = current.tone === "success" ? CircleCheck : CircleAlert;
  return createPortal(
    <div
      data-action-toast
      role={current.tone === "success" ? "status" : "alert"}
      aria-atomic="true"
      onMouseEnter={current.durationMs !== null ? () => setActionToastHovered(true) : undefined}
      onMouseLeave={current.durationMs !== null ? () => setActionToastHovered(false) : undefined}
      onFocusCapture={event => {
        if (dialog) captureToastReturnFocus(event.relatedTarget, dialog);
        if (current.durationMs !== null) setActionToastFocused(true);
      }}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          if (current.durationMs !== null) setActionToastFocused(false);
        }
      }}
      onKeyDown={interactive ? event => {
        if (event.key === "Escape") {
          dismissActionToastFromEscape(event, dialog);
        }
      } : undefined}
      className={`${interactive ? "pointer-events-auto" : "pointer-events-none"} fixed inset-x-0 z-[60] mx-auto flex min-h-12 w-[max-content] max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl bg-inverted px-4 py-2 text-sm font-medium text-fg-inverted shadow-lg motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText] xl:bottom-4 ${inDialog ? "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]" : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"}`}>
      <Icon aria-hidden="true" className={`size-4 shrink-0 ${current.tone === "success" ? "text-[var(--md-toast-confirm)]" : "text-[var(--md-toast-error)]"}`} />
      <span key={current.id} className="min-w-0 py-1 wrap-anywhere">{current.message}</span>
      {current.action && (
        <button
          type="button"
          onClick={triggerActionToastAction}
          className="ml-1 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-sm font-semibold underline underline-offset-2 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          {current.action.label}
        </button>
      )}
      {current.dismissible && (
        <button
          type="button"
          onClick={dismissActionToast}
          aria-label="Dismiss notification"
          className="-mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>,
    dialog ?? document.body,
  );
}

type RedirectToastProps = { message: string; parameter: string; value?: string };

/** Consume only the flash marker; preserve field errors, passage parameters and anchors. */
function RedirectToast({ message, parameter, value = "1", tone }: RedirectToastProps & { tone: Toast["tone"] }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get(parameter) !== value) return;
    showActionToast(message, tone);
    url.searchParams.delete(parameter);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [message, parameter, tone, value]);
  return null;
}

export function RedirectSuccessToast(props: RedirectToastProps) {
  return <RedirectToast {...props} tone="success" />;
}

export function RedirectErrorToast(props: RedirectToastProps) {
  return <RedirectToast {...props} tone="error" />;
}
