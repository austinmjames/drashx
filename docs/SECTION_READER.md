# Section reader

Use `works → sections → section_texts` for text that does not fit the book/chapter/verse spine. Start with a work record, then add sections using each parent's ID. Every parent belongs to the same work. Sibling slugs and positions are unique, but a slug can repeat elsewhere in the outline, so a line named `1` can be below a chapter also named `1`.

Store the readable text on its section (including a leaf or a section that also has children). Each row has a lowercase language code, writing direction and plain text body. For example, `he` is right to left, while `grc` and `en` are left to right. The reader displays the work's original language first, then any other text attached to the section. Enter attribution and license on the work. Imported text becomes publicly readable.

The URL is `/read/sections/<work-slug>/<root-slug>/…/<section-slug>`. The work page lists the roots; each section links to its children and all its ancestors. An invalid parent path is not redirected to a different section with the same slug. The dedicated prefix does not affect `/read/<book>/<chapter>`.

This change adds no corpus data. Verse-based commentary still links to verses. The schema test covers a six-level fixture, same-work and cycle checks, and read-only anonymous access.
