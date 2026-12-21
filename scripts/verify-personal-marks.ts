import { isVerseMarkKind, verseMarkLabel } from "../lib/personal-marks";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

assert(isVerseMarkKind("bookmark") && isVerseMarkKind("highlight"), "bookmark and highlight are the personal mark kinds");
assert(!isVerseMarkKind("note"), "project notes are not personal marks");
assert(verseMarkLabel("bookmark", false) === "Bookmark verse", "an unmarked verse offers a bookmark");
assert(verseMarkLabel("highlight", true) === "Remove highlight", "a highlighted verse can clear the highlight");
console.log("personal mark checks passed");
