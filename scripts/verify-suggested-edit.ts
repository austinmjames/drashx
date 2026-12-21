import { commentaryDocument } from "../lib/commentary-document";
import { commentaryPlainText, trackChangeParts } from "../lib/suggested-edit";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const hebrew = trackChangeParts("בְּרֵאשִׁית", "בְּרֵאשִׁית בָּרָא");
assert(Boolean(hebrew?.some((part) => part.kind === "insert" && part.text.includes("בָּרָא"))), "a Hebrew insertion stays on whole letters");
assert(Boolean(hebrew?.some((part) => part.kind === "equal" && part.text.includes("בְּרֵאשִׁית"))), "unchanged Hebrew stays together");

const greek = trackChangeParts("Ἐν ἀρχῇ", "Ἐν ἀρχῇ ἦν");
assert(Boolean(greek?.some((part) => part.kind === "insert" && part.text.includes("ἦν"))), "a Greek insertion is marked");

const replaced = trackChangeParts("the earth", "the land");
assert(replaced?.filter((part) => part.kind !== "insert").map((part) => part.text).join("") === "the earth", "deleted and unchanged text rebuild the saved note");
assert(replaced?.filter((part) => part.kind !== "delete").map((part) => part.text).join("") === "the land", "inserted and unchanged text rebuild the suggestion");

assert(trackChangeParts("a".repeat(2501), "b") === null, "a very long note skips the inline diff");

const plain = commentaryPlainText(commentaryDocument("First line\nSecond line"));
assert(plain.includes("First line") && plain.includes("Second line"), "suggestion text keeps both lines");

console.log("suggested edit checks passed");
