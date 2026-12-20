// Focus on an editor/control without scrolling the scripture behind the pane.
export function focusInCommentaryPane(target: HTMLElement | null, reveal: HTMLElement | null = target, alignStart = false) {
  if (!target?.isConnected) return;
  target.focus({ preventScroll: true });
  const surface = target.closest<HTMLElement>(".studio-commentary-surface");
  if (!surface || !reveal) return;
  const bounds = surface.getBoundingClientRect();
  const header = surface.querySelector<HTMLElement>(":scope > div > div.sticky");
  const top = Math.max(bounds.top, header?.getBoundingClientRect().bottom ?? bounds.top, 0) + 8;
  const bottom = Math.min(bounds.bottom, window.innerHeight) - 8;
  const region = reveal.getBoundingClientRect();
  if (region.top < top || region.bottom > bottom) {
    const delta = alignStart || region.height > bottom - top || region.top < top ? region.top - top : region.bottom - bottom;
    surface.scrollBy({ top: delta, behavior: "instant" });
  }
}
