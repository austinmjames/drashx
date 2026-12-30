// Verse links: clean chapter address outside, public reader on click, and every book's verse ids understood (#823, #824).
import assert from "node:assert/strict";
import { publicBooks } from "../lib/scripture";
import { fragmentVerse, verseHref, verseReaderHref } from "../lib/verse-link";

assert.equal(verseHref("alma", 37, 6), "/read/alma/37#verse-number-6");
assert.equal(verseReaderHref("genesis", 1, 1, 3), "/read/genesis/1?v=1-3&resume=0");
assert.equal(verseReaderHref("genesis", 1, 3, 3), "/read/genesis/1?v=3&resume=0");
assert.equal(fragmentVerse(new URL("https://example.test" + verseHref("alma", 37, 6)).hash), 6);
for (const book of publicBooks()) assert.equal(fragmentVerse(`#${book.osis}.1.3`), 3, book.osis);
for (const hash of ["", "#", "#verse-number-0", "#verse-number-x", "#main", "#Ps.1", "#Ps.1.3.4"]) assert.equal(fragmentVerse(hash), undefined, hash);
console.log("Verse links and fragments PASS");
