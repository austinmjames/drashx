/** A short hint on the first visit to a screen (AUS-299). Kept on this device only, so guests have it too. */
export const tipScreens = ["reader", "map", "timeline", "project"] as const;
export type TipScreen = (typeof tipScreens)[number];
export const screenTipsKey = "drashx:screen-tips";
/** `seenGuides` were shown or closed; `hideAllGuides` turns off the rest. */
export type SeenTips = { seenGuides: TipScreen[]; hideAllGuides: boolean };

export function parseSeenTips(raw: string | null): SeenTips {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<SeenTips> | null;
    return { seenGuides: tipScreens.filter(screen => Array.isArray(saved?.seenGuides) && saved.seenGuides.includes(screen)), hideAllGuides: saved?.hideAllGuides === true };
  } catch { return { seenGuides: [], hideAllGuides: false }; }
}
/** Tips still to show, as the page's `data-tips`. The stylesheet shows a tip only when it is named there. */
export const tipsLeft = ({ seenGuides, hideAllGuides }: SeenTips) => hideAllGuides ? "" : tipScreens.filter(screen => !seenGuides.includes(screen)).join(" ");

/** Runs before the first paint, so a tip is there from the start or not at all, and nothing moves. */
export function screenTipsInitScript(): string {
  return `(function(){var s=null;try{s=JSON.parse(localStorage.getItem(${JSON.stringify(screenTipsKey)}))}catch(e){}var g=s&&Array.isArray(s.seenGuides)?s.seenGuides:[];document.documentElement.dataset.tips=s&&s.hideAllGuides===true?"":${JSON.stringify(tipScreens)}.filter(function(n){return g.indexOf(n)<0}).join(" ")})();`;
}

let memory: string | null = null;
const read = () => { try { return localStorage.getItem(screenTipsKey); } catch { return memory; } };
function save(next: SeenTips) { memory = JSON.stringify(next); try { localStorage.setItem(screenTipsKey, memory); } catch { /* Kept until the page closes. */ } }
/** Not again on a later visit. The tip on screen stays until it is closed or the reader leaves. */
export function markTipSeen(screen: TipScreen) {
  const seen = parseSeenTips(read());
  if (!seen.seenGuides.includes(screen)) save({ ...seen, seenGuides: [...seen.seenGuides, screen] });
}
export function closeTip(screen: TipScreen) {
  markTipSeen(screen);
  const root = document.documentElement;
  root.dataset.tips = (root.dataset.tips ?? "").split(" ").filter(name => name && name !== screen).join(" ");
}
export function hideAllTips() { save({ ...parseSeenTips(read()), hideAllGuides: true }); document.documentElement.dataset.tips = ""; }
export function resetTips() { const fresh = { seenGuides: [], hideAllGuides: false }; save(fresh); document.documentElement.dataset.tips = tipsLeft(fresh); }
