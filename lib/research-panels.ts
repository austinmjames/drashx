export type PanelId = "left" | "right";
/** `verse` is where the panel should be; null is the top of the chapter. */
export type PanelPlace = { slug: string; chapter: number; verse: number | null; /** Picked, not just scrolled past. */ picked?: boolean };
export type PanelState = { linked: boolean; left: PanelPlace; right: PanelPlace; /** The panel the reader is scrolling, which must not be moved under them. */ moved: PanelId | null };
/** Verse numbers of one chapter, each with the matching `chapter.verse` in the other book. */
export type PanelLinks = Record<string, string>;
export type PanelEvent =
  | { type: "open" | "scroll"; panel: PanelId; place: PanelPlace }
  | { type: "follow"; panel: PanelId; verse: number; links: PanelLinks }
  | { type: "link"; linked: boolean };

const other = (panel: PanelId): PanelId => panel === "left" ? "right" : "left";
const samePlace = (a: PanelPlace, b: PanelPlace) => a.slug === b.slug && a.chapter === b.chapter && a.verse === b.verse && !a.picked === !b.picked;

/** Linked panels in one book stay on one verse. In different books only a picked verse moves the other panel. */
export function movePanels(state: PanelState, event: PanelEvent): PanelState {
  if (event.type === "link") {
    if (state.linked === event.linked) return state;
    const { left, right } = state;
    return event.linked && left.slug === right.slug ? { linked: true, left, right: { ...left, picked: false }, moved: "left" } : { ...state, linked: event.linked, moved: null };
  }
  const { panel } = event, far = other(panel);
  if (event.type === "follow") {
    const [chapter, verse] = (Object.hasOwn(event.links, event.verse) ? event.links[event.verse] : "").split(".").map(Number);
    if (!state.linked || !chapter || !verse) return state;
    return { ...state, [panel]: { ...state[panel], verse: event.verse, picked: true }, [far]: { slug: state[far].slug, chapter, verse, picked: true }, moved: panel };
  }
  // A late scroll from a chapter that has since been replaced says nothing about the new one.
  if (event.type === "scroll" && (event.place.slug !== state[panel].slug || event.place.chapter !== state[panel].chapter)) return state;
  const place = event.type === "scroll" && state[panel].picked ? { ...event.place, picked: false } : event.place;
  const together = state.linked && place.slug === state[far].slug, followed = { ...place, picked: false };
  if (samePlace(state[panel], place) && (!together || samePlace(state[far], followed))) return state;
  return { ...state, [panel]: place, ...(together ? { [far]: followed } : {}), moved: event.type === "scroll" ? panel : null };
}

/** The address of the two panels, so a pair of passages can be saved or sent. */
export function panelsHref(state: Pick<PanelState, "linked" | "left" | "right">, texts: Record<PanelId, string>): string {
  const at = (place: PanelPlace) => `${place.slug} ${place.chapter}${place.verse && place.verse > 1 ? `:${place.verse}` : ""}`;
  const query = new URLSearchParams({ left: at(state.left), right: at(state.right), "left-text": texts.left, "right-text": texts.right });
  if (!state.linked) query.set("linked", "0");
  return `/research/panels?${query}`;
}
