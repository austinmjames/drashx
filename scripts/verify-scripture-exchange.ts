import assert from "node:assert/strict";
import { exportUsfm, exportUsx, parseUsfm, parseUsx } from "../lib/scripture-exchange";

const usfm = "\\id GEN Synthetic\n\\c 1\n\\p\n\\v 1 In the beginning.\n\\v 2 And the earth.\n";
const parsed = parseUsfm(usfm);
assert.deepEqual(parsed.verses, [
  { book: "genesis", chapter: 1, verse: 1, text: "In the beginning." },
  { book: "genesis", chapter: 1, verse: 2, text: "And the earth." },
]);
assert.throws(() => parseUsfm("\\id GEN\n\\c 1\n\\v 1 One\n\\v 1 Again\n"), /Duplicate verse/);
assert.throws(() => parseUsfm("\\id ZZZ\n\\c 1\n\\v 1 One\n"), /Unknown book/);
assert.throws(() => parseUsfm("\\id GEN\n\\c 1\n\\v 1 One\n\\f + note\\f*\n"), /Unsupported USFM marker/);
assert.match(parseUsfm("\\id MAT\n\\c 1\n\\v 1 Βίβλος γενέσεως.\n").verses[0].text, /Βίβλος/);

const usx = exportUsx("Genesis", "Gen", parsed.verses);
assert.deepEqual(parseUsx(usx).verses, parsed.verses);
assert.equal(parseUsx(exportUsx("Genesis", "Gen", [{ book: "genesis", chapter: 1, verse: 1, text: "A < B & C" }])).verses[0].text, "A < B & C");
assert.match(exportUsfm("Genesis", "Gen", parsed.verses), /\\id GEN Genesis/);
console.log("USFM and USX keep verse anchors, reject duplicates and unknown books, and preserve Unicode.");
