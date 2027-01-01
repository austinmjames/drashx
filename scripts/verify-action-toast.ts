import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

type ScheduledTimer = { id: number; ms: number; fn: () => void; cleared: boolean };
let now = 1000;
let nextId = 1;
const timers: ScheduledTimer[] = [];
let mockDialogs: unknown[] = [];
let mockActiveElement: unknown = null;

const originalDateNow = Date.now;
Date.now = () => now;

(globalThis as Record<string, unknown>).window = {
  setTimeout(fn: () => void, ms: number) {
    const entry: ScheduledTimer = { id: nextId++, ms, fn, cleared: false };
    timers.push(entry);
    return entry.id;
  },
  clearTimeout(id?: number) {
    if (id === undefined) return;
    const found = timers.find(t => t.id === id);
    if (found) found.cleared = true;
  },
};
(globalThis as Record<string, unknown>).document = {
  querySelectorAll: (selector: string) => (selector === "dialog[open]" ? mockDialogs : []),
  get activeElement() { return mockActiveElement; },
};

const activeTimers = () => timers.filter(t => !t.cleared);

async function run() {
  const mod = await import("../app/components/action-toast");

  // 1. Plain success toast auto-dismisses after 3200ms and is not forced dismissible.
  timers.length = 0;
  mockDialogs = [];
  mockActiveElement = null;
  mod.showActionToast("Project defaults saved.", "success");
  assert.equal(mod.resolveToastDurationMs("success", false), 3200);
  assert.equal(mod.getActionToastSnapshot()?.message, "Project defaults saved.");
  assert.equal(mod.getActionToastSnapshot()?.dismissible, false);
  assert.equal(activeTimers().length, 1);
  assert.equal(activeTimers()[0].ms, 3200);
  activeTimers()[0].fn();
  assert.equal(mod.getActionToastSnapshot(), null);

  // 2. Error toast is persistent by default and dismissible.
  timers.length = 0;
  mod.showActionToast("Commentary order couldn’t be saved.", "error");
  assert.equal(mod.resolveToastDurationMs("error", false), null);
  assert.equal(mod.getActionToastSnapshot()?.tone, "error");
  assert.equal(mod.getActionToastSnapshot()?.dismissible, true);
  assert.equal(activeTimers().length, 0, "error toast must not schedule auto-dismiss");

  // Manual dismiss clears the persistent error toast.
  mod.dismissActionToast();
  assert.equal(mod.getActionToastSnapshot(), null);

  // 3. Actionable success toast uses 6000ms timeout and pauses/resumes cleanly.
  timers.length = 0;
  now = 5000;
  let undoCalled = 0;
  mod.showActionToast("Saved.", "success", {
    action: {
      label: "Undo",
      onClick: () => {
        undoCalled += 1;
        mod.showActionToast("Reverted.", "success");
      },
    },
  });
  const firstId = mod.getActionToastSnapshot()?.id;
  assert.equal(mod.resolveToastDurationMs("success", true), 6000);
  assert.equal(mod.getActionToastSnapshot()?.dismissible, true);
  assert.equal(activeTimers().length, 1);
  assert.equal(activeTimers()[0].ms, 6000);

  // Pause after 2500ms -> 3500ms remaining; id does not change.
  now = 7500;
  mod.pauseActionToastTimer();
  assert.equal(activeTimers().length, 0);
  assert.equal(mod.getActionToastSnapshot()?.id, firstId);

  mod.resumeActionToastTimer();
  assert.equal(activeTimers().length, 1);
  assert.equal(activeTimers()[0].ms, 3500);
  assert.equal(mod.getActionToastSnapshot()?.id, firstId);

  // Triggering action dismisses prior toast first so synchronous replacement toast survives.
  mod.triggerActionToastAction();
  assert.equal(undoCalled, 1);
  assert.equal(mod.getActionToastSnapshot()?.message, "Reverted.");
  assert.notEqual(mod.getActionToastSnapshot()?.id, firstId);

  // 4. Regression test for QA Bug 1: independent hover + focus hold.
  timers.length = 0;
  now = 10000;
  mod.showActionToast("Updated.", "success", { action: { label: "Undo", onClick: () => {} } });
  assert.equal(activeTimers().length, 1);
  assert.equal(activeTimers()[0].ms, 6000);

  // Move time forward 1500ms, then activate both hover and focus.
  now = 11500;
  mod.setActionToastHovered(true);
  mod.setActionToastFocused(true);
  assert.equal(activeTimers().length, 0, "timer must be paused when hovered and focused");
  assert.equal(mod.getActionToastHoldState().remainingMs, 4500);

  // Clear hover while focus remains -> timer MUST stay paused.
  mod.setActionToastHovered(false);
  assert.equal(activeTimers().length, 0, "timer must stay paused when focus remains after pointer leaves");
  assert.equal(mod.getActionToastHoldState().isFocused, true);
  assert.equal(mod.getActionToastHoldState().isHovered, false);

  // Re-hover, then clear focus while hover remains -> timer MUST stay paused.
  mod.setActionToastHovered(true);
  mod.setActionToastFocused(false);
  assert.equal(activeTimers().length, 0, "timer must stay paused when hover remains after blur");
  assert.equal(mod.getActionToastHoldState().isHovered, true);
  assert.equal(mod.getActionToastHoldState().isFocused, false);

  // Clear hover too -> BOTH cleared -> timer MUST resume with remaining 4500ms.
  mod.setActionToastHovered(false);
  assert.equal(activeTimers().length, 1, "timer must resume once both hover and focus clear");
  assert.equal(activeTimers()[0].ms, 4500);

  // Replacing toast while held resets hover/focus flags so new toast runs normally.
  mod.setActionToastFocused(true);
  assert.equal(activeTimers().length, 0);
  mod.showActionToast("Saved again.", "success");
  assert.equal(mod.getActionToastHoldState().isHovered, false);
  assert.equal(mod.getActionToastHoldState().isFocused, false);
  assert.equal(activeTimers().length, 1);
  assert.equal(activeTimers()[0].ms, 3200);
  mod.dismissActionToast();

  // 5. Regression test for QA Bug 2: Escape / dialog cancel inside a native <dialog>.
  let focusCalls: string[] = [];
  const makeControl = (name: string, opts: { insideToast?: boolean; connected?: boolean; disabled?: boolean } = {}) => ({
    name,
    isConnected: opts.connected ?? true,
    disabled: opts.disabled ?? false,
    closest: (sel: string) => (opts.insideToast && sel === "[data-action-toast]" ? {} : null),
    focus: () => { focusCalls.push(name); },
  });
  const saveButton = makeControl("save-button");
  const fallbackButton = makeControl("fallback-button");
  const toastUndoButton = makeControl("toast-undo-button", { insideToast: true });
  const mockDialog = {
    isConnected: true,
    open: true,
    contains: (node: unknown) => node === saveButton || node === fallbackButton || node === toastUndoButton,
    querySelectorAll: () => [toastUndoButton, fallbackButton, saveButton],
    focus: () => { focusCalls.push("dialog"); },
  };
  mockDialogs = [mockDialog];
  mockActiveElement = saveButton;

  timers.length = 0;
  mod.showActionToast("Saved in dialog.", "success", { action: { label: "Undo", onClick: () => {} } });

  // Focus moves from saveButton into toastUndoButton; Escape fires inside toast.
  let defaultPrevented = false;
  let propagationStopped = false;
  const handled = mod.dismissActionToastFromEscape(
    {
      preventDefault: () => { defaultPrevented = true; },
      stopPropagation: () => { propagationStopped = true; },
    },
    mockDialog as unknown as HTMLDialogElement,
  );
  assert.equal(handled, true);
  assert.equal(defaultPrevented, true, "Escape must prevent default dialog cancel");
  assert.equal(propagationStopped, true, "Escape must stop propagation");
  assert.equal(mockDialog.open, true, "dialog must remain open after dismissing toast");
  assert.equal(mod.getActionToastSnapshot(), null, "toast must be dismissed");
  assert.deepEqual(focusCalls, ["save-button"], "focus must return to the previous control inside the dialog");

  // If the previously focused element disconnects, fall back to a connected focusable control outside the toast.
  focusCalls = [];
  const goneButton = makeControl("gone-button", { connected: true });
  mockActiveElement = goneButton;
  mod.showActionToast("Saved again in dialog.", "error");
  goneButton.isConnected = false;
  mod.dismissActionToastFromEscape({ preventDefault() {}, stopPropagation() {} }, mockDialog as unknown as HTMLDialogElement);
  assert.equal(mockDialog.open, true);
  assert.deepEqual(focusCalls, ["fallback-button"], "focus must fall back to a non-toast control inside the dialog");

  mockDialogs = [];
  mockActiveElement = null;

  // 6. Error toast with explicit Reload/Retry action stays persistent until dismissed or invoked.
  timers.length = 0;
  let reloaded = 0;
  mod.showActionToast("Saved. Reload this page to refresh the commentary.", "error", {
    action: { label: "Reload", onClick: () => { reloaded += 1; } },
  });
  assert.equal(activeTimers().length, 0);
  mod.triggerActionToastAction();
  assert.equal(reloaded, 1);
  assert.equal(mod.getActionToastSnapshot(), null);

  // 7. Explicit durationMs override works cleanly (including null for persistent success).
  timers.length = 0;
  mod.showActionToast("Pinned notice.", "success", { durationMs: null });
  assert.equal(activeTimers().length, 0);
  assert.equal(mod.getActionToastSnapshot()?.dismissible, true);
  mod.dismissActionToast();

  // A stale notice can be withdrawn by its id without touching a newer one (#969).
  const stale = mod.showActionToast("Old offer", "error"), newer = mod.showActionToast("Not saved", "error");
  mod.withdrawActionToast(stale); mod.withdrawActionToast(null);
  assert.equal(mod.getActionToastSnapshot()?.message, "Not saved");
  mod.withdrawActionToast(newer); assert.equal(mod.getActionToastSnapshot(), null);

  // 8. Source invariants for accessibility, dialog cancel interception, forced-colors, safe areas, and no raw color literals.
  const src = fs.readFileSync(path.join(process.cwd(), "app/components/action-toast.tsx"), "utf8");
  assert.match(src, /role=\{current\.tone === "success" \? "status" : "alert"\}/);
  assert.match(src, /aria-atomic="true"/);
  assert.match(src, /pointer-events-auto/);
  assert.match(src, /min-h-11/);
  assert.match(src, /focus-visible:outline/);
  assert.match(src, /forced-colors:/);
  assert.match(src, /motion-reduce:/);
  assert.match(src, /aria-label="Dismiss notification"/);
  assert.match(src, /addEventListener\("cancel", onDialogCancel, true\)/);
  assert.match(src, /setActionToastHovered/);
  assert.match(src, /setActionToastFocused/);
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");

  Date.now = originalDateNow;
  console.log("Action toast persistence, actions, hover/focus pause, dialog Escape, and accessibility checks passed.");
}

run().catch(err => {
  Date.now = originalDateNow;
  console.error(err);
  process.exit(1);
});
