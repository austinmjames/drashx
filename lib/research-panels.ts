export type PanelId = "left" | "right";

export type PanelPlace = { book: string; chapter: number; verse: number | null };

export type ResearchPanelState = {
  linked: boolean;
  sequence: number;
  left: PanelPlace;
  right: PanelPlace;
};

export type ResearchPanelEvent =
  | { type: "navigate"; panel: PanelId; place: PanelPlace; sequence: number }
  | { type: "link"; linked: boolean; sequence: number };

export const initialResearchPanels: ResearchPanelState = {
  linked: true,
  sequence: 0,
  left: { book: "genesis", chapter: 1, verse: null },
  right: { book: "matthew", chapter: 1, verse: null },
};

function samePlace(a: PanelPlace, b: PanelPlace) {
  return a.book === b.book && a.chapter === b.chapter && a.verse === b.verse;
}

/** Apply one panel event. Older sequence numbers are ignored so a late response cannot move the panes backward. */
export function reduceResearchPanels(state: ResearchPanelState, event: ResearchPanelEvent): ResearchPanelState {
  if (event.sequence <= state.sequence) return state;
  if (event.type === "link") {
    if (state.linked === event.linked) return { ...state, sequence: event.sequence };
    if (!event.linked) return { ...state, linked: false, sequence: event.sequence };
    return {
      linked: true,
      sequence: event.sequence,
      left: state.left,
      right: { ...state.right, chapter: state.left.chapter, verse: state.left.verse },
    };
  }
  const next = { ...state, sequence: event.sequence, [event.panel]: event.place };
  if (!state.linked) return next;
  const other: PanelId = event.panel === "left" ? "right" : "left";
  const synced = { ...state[other], chapter: event.place.chapter, verse: event.place.verse };
  if (samePlace(state[other], synced)) return next;
  return { ...next, [other]: synced };
}
