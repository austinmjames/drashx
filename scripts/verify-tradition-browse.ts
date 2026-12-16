import assert from "node:assert/strict";
import { TANAKH_BOOKS, NT_BOOKS } from "./catalog";
import { browserStart, browserView, chapterDestination } from "../lib/reader-navigation";
import { traditionForNaming, traditionPathForBook, traditionView } from "../lib/tradition-browse";

const jewish = ["judaism", "tanakh", "torah", "genesis"];
const christian = ["christianity", "old-testament", "genesis"];
assert.deepEqual(traditionView(jewish)?.trail.map(item => item.label), ["Judaism", "Tanakh", "Torah", "Bereishit"]);
assert.deepEqual(traditionView(christian)?.trail.map(item => item.label), ["Christianity", "Old Testament", "Genesis"]);
assert.equal(traditionView(jewish)?.book, traditionView(christian)?.book, "shared books use the same permanent catalog identity");
assert.deepEqual(traditionView(christian.slice(0, 2))?.options.slice(5, 9).map(o => o.book?.osis), ["Josh", "Judg", "Ruth", "1Sam"]);
assert.equal(traditionView(christian.slice(0, 2))?.options.at(-1)?.book?.osis, "Mal");
assert.equal(traditionForNaming("neutral"), null);
assert.equal(traditionForNaming("jewish"), "judaism");
assert.equal(traditionForNaming("christian"), "christianity");
assert.equal(traditionView(["judaism", "tanakh", "gospels"]), null);
assert.equal(traditionView([...jewish, "typo"]), null);
for (const book of TANAKH_BOOKS) {
  for (const id of ["judaism", "christianity"] as const) {
    const path = traditionPathForBook(id, book.slug);
    assert(path);
    assert.equal(traditionView(path)?.book, book);
  }
}
for (const book of NT_BOOKS) {
  const path = traditionPathForBook("christianity", book.slug);
  assert(path);
  assert.equal(traditionView(path)?.book, book);
  assert.equal(traditionPathForBook("judaism", book.slug), undefined);
}
const loaded = {genesis:[1,2], mark:[1,2]};
assert.deepEqual(browserView({kind:"library"}, loaded).options.map(o => o.label), ["Judaism", "Christianity"]);
assert.deepEqual(browserView(browserStart(undefined, "jewish"), loaded).options.map(o => o.label), ["Tanakh"]);
assert.deepEqual(browserView(browserStart(undefined, "christian"), loaded).options.map(o => o.label), ["Old Testament", "New Testament"]);
assert.equal(chapterDestination("fixture", traditionView(jewish)!.book!.slug, 2), chapterDestination("fixture", traditionView(christian)!.book!.slug, 2));
console.log("Both religions share all 39 catalog book objects; Christian New Testament and project routes also verified.");
