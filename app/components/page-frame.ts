const widths = {
  /** Sign-in and other single forms. */
  narrow: "max-w-md",
  /** Lists, articles, tools and help. The default. */
  reading: "max-w-3xl",
  /** Pages with a section list beside the content. */
  split: "max-w-5xl",
  /** A list beside its preview. */
  wide: "max-w-6xl",
  /** Project maps. */
  full: "max-w-7xl",
  /** A map beside its panel: all the room there is. */
  workspace: "max-w-[120rem]",
} as const;

/** The one frame for a page: the title starts at the same place on every route, so moving
 * between pages never shifts the header. Use it for the page and for its loading state. */
export function pageFrame(width: keyof typeof widths = "reading", extra = "") {
  return `mx-auto grid w-full min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 py-4 sm:px-6 sm:py-6 ${widths[width]}${extra && ` ${extra}`}`;
}
