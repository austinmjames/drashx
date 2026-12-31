# Phone sheets (AUS-314, #498)

**New or migrated sheets:** use `ModalDialog sheet closeLabel="…"` (`app/components/modal-dialog.tsx`). It pins the title and Close button outside the scrolling part, limits the height to the visible screen (`dvh`, not `vh`), and handles focus, Escape, a tap on the scrim and the safe area.

**When the same element is a popover on wide screens:** use `sheetSurfaceClass` with a `max-h-[…dvh]`, no top padding, and `sheetHeaderClass` on its first row.

| Sheet | Built with |
| --- | --- |
| Reader options | `ModalDialog` |
| Projects, Profile, More, profile card | `sheetSurfaceClass` + `sheetHeaderClass` |
| Book and chapter browser | `sheetSurfaceClass` + its own sticky row |
| Commentary panel, word study | own surface, title row already sticky |

Left out on purpose: footnote, avatar and project icon builders.

Check: `scripts/verify-phone-sheets-browser.mjs` (320×568, 568×320, 390×700 RTL, 1280×800). Chromium only; Safari with its toolbars open still needs a look on a real iPhone.
