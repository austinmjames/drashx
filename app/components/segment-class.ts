/** The look of every row of choices: one pill track, one gray pill for the choice (#332, #497).
 * Prefer `Segmented`. Use these classes when the choices are links, tabs or radio buttons.
 * If the row can scroll, scroll a plain row inside the track, so the track stays put.
 * The drawn shapes are 36px and 32px tall; each choice keeps a 44px target. Both fills are
 * see-through, so a track shows on any surface. */
export const segmentTrackClass = "relative isolate min-w-0 before:pointer-events-none before:absolute before:inset-x-0 before:inset-y-1 before:-z-10 before:rounded-full before:bg-fg-primary/5 before:content-[''] forced-colors:before:border";

const chosen = ["aria-pressed", "aria-selected", "aria-[current=page]", "peer-checked"] as const;
// Written out in full so Tailwind can find them.
const states: Record<typeof chosen[number], string> = {
  "aria-pressed": "aria-pressed:font-semibold aria-pressed:text-fg-primary aria-pressed:before:bg-fg-primary/15 forced-colors:aria-pressed:before:border-2",
  "aria-selected": "aria-selected:font-semibold aria-selected:text-fg-primary aria-selected:before:bg-fg-primary/15 forced-colors:aria-selected:before:border-2",
  "aria-[current=page]": "aria-[current=page]:font-semibold aria-[current=page]:text-fg-primary aria-[current=page]:before:bg-fg-primary/15 forced-colors:aria-[current=page]:before:border-2",
  "peer-checked": "peer-checked:font-semibold peer-checked:text-fg-primary peer-checked:before:bg-fg-primary/15 forced-colors:peer-checked:before:border-2 peer-focus-visible:before:outline-2 peer-focus-visible:before:outline-focus-ring",
};
/** One choice. Mark it with `aria-pressed`, `aria-selected`, `aria-current="page"` or a checked `peer` radio button. */
export const segmentClass = `relative isolate inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 px-3 text-center text-sm leading-tight text-fg-secondary hover:text-fg-primary before:absolute before:inset-x-0.5 before:inset-y-1.5 before:-z-10 before:rounded-full before:content-[''] focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${chosen.map(state => states[state]).join(" ")}`;
/** Added to `segmentClass` where every choice has an icon: icon above a short label on phones, beside it from `sm` up. */
export const segmentStackedClass = "max-sm:min-h-14 max-sm:flex-col max-sm:gap-0.5 max-sm:px-1 max-sm:text-[13px]";
