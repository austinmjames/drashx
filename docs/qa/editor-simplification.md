# Editor simplification (#304)

- Commentary and article editors show a live count of prose words, not title text or footnote markers. No writing-goal controls or commentary-template picker are shown on either layout.
- Open an existing note previously written with a template. Its formatting and content must still be editable and save normally.
- Confirm an unsaved commentary draft can still be recovered after a same-tab reload. Existing local preferences are not removed or read by the editor.
- Run `node --import tsx scripts/verify-writing-word-count.ts` for prose segmentation. Use `--editor-simplified` with `scripts/verify-commentary-insertion.mjs` to exercise the commentary and article browsers at 390px and 1280px.
