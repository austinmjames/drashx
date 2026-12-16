"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

type Toast = { message: string; tone: "success" | "error"; target: HTMLDialogElement | null };
let toast: Toast | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const getToast = () => toast;
const getServerToast = () => null;
const notify = () => listeners.forEach(listener => listener());

/** A native dialog is in the browser's top layer; put its feedback there too. */
export function showActionToast(message: string, tone: Toast["tone"] = "success") {
  if (!message) return;
  const target = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1) ?? null;
  toast = { message, tone, target };
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { toast = null; notify(); }, 3200);
  notify();
}

export function ActionToastViewport() {
  const current = useSyncExternalStore(subscribe, getToast, getServerToast);
  if (!current) return null;
  const inDialog = Boolean(current.target?.isConnected && current.target.open);
  const Icon = current.tone === "success" ? CheckCircle2 : CircleAlert;
  return createPortal(
    <div data-action-toast role={current.tone === "success" ? "status" : "alert"} aria-atomic="true"
      className={`pointer-events-none fixed inset-x-0 z-[60] mx-auto flex min-h-12 w-[max-content] max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl bg-inverted px-4 py-3 text-sm font-medium text-fg-inverted shadow-lg md:bottom-4 ${inDialog ? "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]" : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"}`}>
      <Icon aria-hidden="true" className={`size-4 shrink-0 ${current.tone === "success" ? "text-[var(--md-toast-confirm)]" : "text-[var(--md-toast-error)]"}`} strokeWidth={1.5} />
      <span className="min-w-0 wrap-anywhere">{current.message}</span>
    </div>,
    inDialog ? current.target! : document.body,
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
