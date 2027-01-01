// iOS Safari can pan the visual viewport to a focused editor without
// resizing the layout viewport. Keep the native dialog in the visible area.
// The reader behind it is frozen while the sheet covers it, and scrolls on
// its own while the sheet is only half open.
export type MobileStudioModal = {
  /** Freezes the reader where it stands, or lets it scroll again from there. */
  hold: (held: boolean) => void;
  /** Moves the reader by this much, unless the person has scrolled it themselves. */
  move: (by: number) => void;
  /** Ends it. True when the person scrolled the reader meanwhile, so it stays where they left it. */
  release: () => boolean;
};
export function bindMobileStudioModal(dialog: HTMLDialogElement, anchor: { url: string; x: number; y: number }): MobileStudioModal {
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
  viewport?.addEventListener("resize", updateViewport);
  viewport?.addEventListener("scroll", updateViewport);
  // `settled` is where this code last left the reader. Anywhere else, the person scrolled there.
  let held = false, y = anchor.y, settled = anchor.y, url = anchor.url, scrolled = false, released = false;
  const place = () => body.style.setProperty("--studio-reader-locked-y", `${-y}px`);
  const scroll = (top: number) => { window.scrollTo({ left: anchor.x, top, behavior: "instant" }); settled = window.scrollY; };
  const look = () => { if (!held && Math.abs(window.scrollY - settled) > 1) scrolled = true; };
  const hold = (next: boolean) => {
    if (released || next === held) return;
    if (next) {
      look();
      y = window.scrollY; url = window.location.href; held = true;
      // On the body, which is what moves: a value on the root would restyle every element in the passage.
      place();
      body.style.setProperty("--studio-reader-locked-x", `${-anchor.x}px`);
      root.setAttribute("data-studio-reader-locked", "");
    } else {
      held = false;
      root.removeAttribute("data-studio-reader-locked");
      body.style.removeProperty("--studio-reader-locked-y");
      body.style.removeProperty("--studio-reader-locked-x");
      if (window.location.href === url) scroll(y);
    }
  };
  hold(true);
  return {
    hold,
    move: by => {
      look();
      if (released || scrolled) return;
      if (held) { y += by; place(); } else scroll(window.scrollY + by);
    },
    release: () => {
      if (released) return scrolled;
      look();
      hold(false);
      released = true;
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
      dialog.style.removeProperty("--studio-sheet-height");
      dialog.style.removeProperty("--studio-sheet-top");
      if (!scrolled && window.location.href === anchor.url) window.scrollTo({ left: anchor.x, top: anchor.y, behavior: "instant" });
      return scrolled;
    },
  };
}
