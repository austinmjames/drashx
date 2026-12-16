# Hebrew Bible and Standard English addresses

Uses the [United Bible Societies Institute for Computer Assisted Publishing
VRS data](https://github.com/ubsicap/versification_json), MIT; see
[license](UBS-LICENSE.txt). The source describes an English numbering used by
many editions, not every English or Christian Bible. Supported scope is the
39-book Hebrew Bible catalog; New Testament numbering is untouched.

Regenerate from
[`eng.vrs` at commit 0833abd](https://raw.githubusercontent.com/ubsicap/versification_json/0833abd5252e810fc76e80919a3109ed9c9cc3ae/examples/eng.vrs)
with `python3 scripts/import-english-versification.py eng.vrs` (pass `--check`
to verify a checked-in artifact). Its SHA-256 is pinned in the script.
The map labels and resolves canonical addresses; it does not assign IDs,
rewrite scripture, reorder book canons, or change which verse owns a note.
Source verse zero is a heading. Multiple original verses may belong to one
heading. Explicit unresolved splits keep their Hebrew label; an unmapped
English address must not silently resolve to Hebrew.
