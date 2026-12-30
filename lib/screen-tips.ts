/** Short pointed tips on the first visit to a screen (AUS-299). Kept on this device only, so guests have them too. */
export const tipScreens = ["reader", "map", "timeline", "project"] as const;
export type TipScreen = (typeof tipScreens)[number];
export const screenTipsKey = "drashx:screen-tips";
/** `seenGuides` were shown; `hideAllGuides` turns off the rest. */
export type SeenTips = { seenGuides: TipScreen[]; hideAllGuides: boolean };
/** Each step points at the first control that matches and can be seen. A step without one is left out. */
export type TipStep = { target: string; text: string };

export const tipSteps: Record<TipScreen, readonly TipStep[]> = {
  reader: [
    { target: 'main button[aria-label^="Choose book and chapter"]', text: "Go to another book or chapter." },
    { target: 'main button[aria-label="Reader options"]', text: "Change the translation, text size and layout." },
    { target: "main .verse-commentary-trigger", text: "Select a verse number to open its commentary." },
    { target: "main [data-word-study]", text: "Select a word for its meaning and form." },
  ],
  map: [
    { target: 'main form[aria-label="Map places"]', text: "Find a place by name." },
    { target: 'main section[aria-label="Map place list"] li button', text: "Select a place to see it on the map, with its verses." },
    { target: 'main button[aria-label="Layers"]', text: "Choose what the map shows." },
  ],
  timeline: [
    { target: 'main form[aria-label="Timeline"]', text: "Find an event, a person or a year." },
    { target: 'main button[title="Filter timeline"]', text: "Show only the events you want." },
    { target: "main [data-timeline-track] button[aria-expanded]", text: "Open an event for its details and sources." },
  ],
  project: [
    { target: "main .verse-commentary-trigger", text: "Select a verse number to write commentary." },
    { target: 'main button[aria-label^="Edit translation"]', text: "Edit the translation of a verse." },
    { target: 'main button[aria-label="Reader options"]', text: "Change the text size, layout and more." },
  ],
};

export function parseSeenTips(raw: string | null): SeenTips {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<SeenTips> | null;
    return { seenGuides: tipScreens.filter(screen => Array.isArray(saved?.seenGuides) && saved.seenGuides.includes(screen)), hideAllGuides: saved?.hideAllGuides === true };
  } catch { return { seenGuides: [], hideAllGuides: false }; }
}
let memory: string | null = null;
const read = () => { try { return localStorage.getItem(screenTipsKey); } catch { return memory; } };
function save(next: SeenTips) { memory = JSON.stringify(next); try { localStorage.setItem(screenTipsKey, memory); } catch { /* Kept until the page closes. */ } }
export function tipsWanted(screen: TipScreen) { const seen = parseSeenTips(read()); return !seen.hideAllGuides && !seen.seenGuides.includes(screen); }
/** Not again on a later visit. */
export function markTipsSeen(screen: TipScreen) {
  const seen = parseSeenTips(read());
  if (!seen.seenGuides.includes(screen)) save({ ...seen, seenGuides: [...seen.seenGuides, screen] });
}
export const hideAllTips = () => save({ ...parseSeenTips(read()), hideAllGuides: true });
export const resetTips = () => save({ seenGuides: [], hideAllGuides: false });
