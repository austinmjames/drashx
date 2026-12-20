# Writing goals and word counts (#162)
Historical release checklist. Goal controls were removed from the editors in #304; live word counts remain.

Commentary and introduction/article editors show a live count for the current body. The title field, linked article labels, and footnote markers and bodies do not count; headings and list prose inside an article do. Counts use native Unicode word segmentation without making network requests. They are intentionally not announced on every keystroke.

An optional target applies to each piece of writing of the given type in this project. The target is private to the current account and browser, separate for commentary and articles, and is not written to project data or a manuscript export. Viewers do not get editing or goal controls. Escape closes the goal disclosure without closing or saving the manuscript editor; Enter in the target field saves only the goal. Invalid values and unavailable storage leave the prior target unchanged.

Run `node --import tsx scripts/verify-writing-word-count.ts`. For a working browser check, use the disposable fixture in `scripts/verify-commentary-insertion.mjs` (mobile and desktop, draft and article flows, viewer exclusion). In production-build mode, use the same disposable Supabase port when building and running the fixture. Check that setting a goal and editing the title do not mutate the manuscript or change the body count, draft recovery restores the count, article and commentary goals stay distinct, mobile has no lateral overflow, and the target remains readable in dark mode.
