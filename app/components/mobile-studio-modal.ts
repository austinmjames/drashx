// iOS Safari can pan the visual viewport to a focused editor without
// resizing the layout viewport. Keep the native dialog in the visible area
// and freeze the reader itself while the sheet is open.
export function bindMobileStudioModal(dialog: HTMLDialogElement, anchor: { url: string; x: number; y: number }) {
  const root = document.documentElement, body = document.body;
  const viewport = window.visualViewport;
  const updateViewport = () => {
    // Don't counteract pinch zoom. Only follow normal-scale viewport changes
    // such as the keyboard or browser chrome.
    if (viewport && Math.abs(viewport.scale - 1) < 0.01 && viewport.height > 0) {
      dialog.style.setProperty("--studio-sheet-height", `${viewport.height}px`);
      dialog.style.setProperty("--studio-sheet-top", `${Math.max(0, viewport.offsetTop)}px`);
    } else {
      dialog.style.removeProperty("--studio-sheet-height");
      dialog.style.removeProperty("--studio-sheet-top");
    }
  };
  // Reads the screen first: after the writes below it would lay the page out twice.
  updateViewport();
  // On the body, which is what moves: a value on the root would restyle every element in the passage.
  body.style.setProperty("--studio-reader-locked-y", `${-anchor.y}px`);
  body.style.setProperty("--studio-reader-locked-x", `${-anchor.x}px`);
  root.setAttribute("data-studio-reader-locked", "");
  viewport?.addEventListener("resize", updateViewport);
  viewport?.addEventListener("scroll", updateViewport);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    viewport?.removeEventListener("resize", updateViewport);
    viewport?.removeEventListener("scroll", updateViewport);
    dialog.style.removeProperty("--studio-sheet-height");
    dialog.style.removeProperty("--studio-sheet-top");
    root.removeAttribute("data-studio-reader-locked");
    body.style.removeProperty("--studio-reader-locked-y");
    body.style.removeProperty("--studio-reader-locked-x");
    if (window.location.href === anchor.url) {
      window.scrollTo({ left: anchor.x, top: anchor.y, behavior: "instant" });
    }
  };
}
