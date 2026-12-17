"use client";

import type { MouseEvent } from "react";

function visibleMain() {
  return Array.from(document.querySelectorAll<HTMLElement>("main, [role='main']")).find(
    (landmark) => !landmark.closest("[hidden], [inert], [aria-hidden='true']")
      && landmark.getClientRects().length > 0
      && getComputedStyle(landmark).visibility === "visible",
  );
}

function focusMain(landmark: HTMLElement) {
  if (!landmark.hasAttribute("tabindex")) landmark.tabIndex = -1;
  landmark.dataset.skipDestination = "";
  landmark.focus({ preventScroll: true });
  landmark.scrollIntoView({ block: "start" });
}

export function SkipToMain() {
  function skip(event: MouseEvent<HTMLAnchorElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const landmark = visibleMain();
    if (!landmark) return;
    event.preventDefault();
    focusMain(landmark);

    // A streaming placeholder can be replaced after the link is activated.
    const observer = new MutationObserver(() => {
      if (landmark.isConnected && landmark.getClientRects().length > 0) return;
      if (document.activeElement !== document.body) {
        observer.disconnect();
        return;
      }
      const replacement = visibleMain();
      if (replacement && replacement !== landmark) {
        observer.disconnect();
        focusMain(replacement);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "style", "inert"] });
    window.setTimeout(() => observer.disconnect(), 3000);
  }

  return <a href="#main" className="dx-skip-link" onClick={skip}>Skip to main content</a>;
}
