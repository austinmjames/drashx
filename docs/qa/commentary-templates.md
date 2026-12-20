# Reusable commentary templates (#164)
Historical release checklist. The template picker was hidden in #304; previously inserted outlines remain ordinary editable commentary text.

Passage study, Word study, and Source comparison are built-in outlines with original DrashX prompts and no external dependency. They live behind one disclosure in the commentary editor. Selecting a template only previews its purpose; Add outline appends editable blocks without overwriting prose, title, or footnotes. A single Undo removes the insertion without undoing earlier writing. Appending to an empty draft does not leave an empty leading block. Viewers and translation editors do not get the templates control. Nothing is shared or saved until the normal commentary save.

Verify the normalized paragraphs and existing Unicode with `node --import tsx scripts/verify-commentary-templates.ts`. The optimized reader browser fixture checks an actual recovered Greek/Hebrew draft, selecting and inserting formatted prompts, undoing only the outline, retention of the original title and text, phone/desktop layout, and viewer exclusion.
