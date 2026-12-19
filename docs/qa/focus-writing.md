# Focus writing (#165)

Use the existing full-pane composer for a new commentary, or Expand commentary editor when editing an existing note. The feature reuses both paths and adds no toolbar. Controls visually covered by the editor are temporarily inactive, within the same pane only, even if new controls appear while writing. On desktop the Scripture pane remains available. Escape in an expanded existing note restores the inline editor without discarding the text; a new-note Escape keeps the existing confirm/discard behavior. Reopening, resizing, or leaving focus does not commit a note.

Verify in the optimized commentary insertion fixture on a phone/touch and desktop/keyboard. Check the existing 44 px controls, covered note actions from outside the focus region, visible region, Escape behavior, draft continuity, and permission/deep-link regression for viewers. The change is UI-only, with no new publication permissions, schema changes, or external dependencies.
