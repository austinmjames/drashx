import { flushSync } from "react-dom";

/** Changes the panes without moving the text the reader is on: the chosen verse if it can be seen, else the first one in view.
 * The text wraps differently in a new width, so without this the page would show other verses. */
export function holdVerse(reader: HTMLElement | null | undefined, change: () => void, verse?: string) {
  const seen = (card: Element) => { const box = card.getBoundingClientRect(); return box.height > 0 && box.bottom > 96 && box.top < window.innerHeight; };
  const chosen = verse ? document.getElementById(verse) : reader?.querySelector(".verse-commentary-trigger[aria-pressed=true]")?.closest("[data-studio-verse-card]");
  const card = chosen && seen(chosen) ? chosen : [...reader?.querySelectorAll("[data-studio-verse-card]") ?? []].find(seen);
  const before = card?.getBoundingClientRect().top;
  flushSync(change);
  if (!card || before === undefined) return;
  const settle = () => { const moved = card.isConnected ? card.getBoundingClientRect().top - before : 0; if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" }); };
  settle();
  // The browser may add its own adjustment after this one.
  requestAnimationFrame(settle);
}
