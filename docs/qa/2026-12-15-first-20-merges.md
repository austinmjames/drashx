# DrashX QA and Material 3 review: first 20 merges

**Production checkpoint:** [#129](https://github.com/austinmjames/drashx/pull/129), commit `3ac2c27e4d39d7696d1bb355de074da06890a14d`, deployed on December 15, 2026.

**Range, in merge order:** #119, #120, #121, #122, #123, #19, #124, #93, #125, #126, #21, #20, #22, #105, #18, #101, #104, #127, #128, #129. Homepage visuals were intentionally left alone.

## What was checked

- The public production homepage, Hebrew and Greek readers, catalog, pricing, Settings, both guides, Attributions, sign-in, registration, project entry and new project, and the invitation entry all returned a reachable page or appropriate sign-in state.
- The same build passed 42 route and viewport checks at 375px light, 390px dark, and 1280px light. No horizontal overflow was detected. Hebrew remained RTL. The 216 sampled named navigation and reader targets were at least 44px in each dimension.
- The browser checked reduced-motion preference, reader keyboard shortcuts, dialog dismissal, and keyboard focus versus touch selection. The Material color regression checked paired contrast, including neutral verse selection.
- A synthetic signed-in browser fixture checked editor at 375px, viewer at 390px, owner at 1280px, and a non-member denial. It opened the project reader and its commentary panel, verified a pinned chapter article and private reply, and reached export. The owner fixture also verified current-password reauthentication and a password change. No production credentials or project records were used.
- The app regression suite passed for text sources, references, word study, print trims, legal, profiles, rich text and footnotes, translation fallback, brand assets, and chapter article formatting. This supplements the release-specific checks for native PDF generation, per-project writes, and database permissions.
- Reviewed the affected controls for discoverability, duplicates, unnecessary copy and decoration, and clear current versus planned actions, citing [Material 3 color roles](https://m3.material.io/styles/color/the-color-system/).

## Simplification

- Reader options no longer repeats shortcut hints already in Need Help; the commands and guide still work (#129).
- Settings showed **Edit profile** under Profile and **Manage account** under Account, but both opened the same screen. The owner clarified the distinction: Account is the one destination for private name, email and password settings. Public Profile is separate; do not redirect that section to private account details.
- Preserve the gray selected-verse background, keyboard-only number outline, and single project reader. Keep the compact disclosure for planned Pro features instead of adding upgrade prompts to working controls.

**Follow-up:** The export preview did not count Chapter Introductions in chapters with no otherwise printable verses or verse notes. The follow-up keeps chapters with printable introductions, including when the annotated-only filter removes all verse rows. The regression covers article-only, empty, and commentary-disabled exports.

The next scheduled batch starts with merge 21. Book pages is a separate release and is not included in this range.
