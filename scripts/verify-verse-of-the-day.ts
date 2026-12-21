import assert from "node:assert/strict";
import { verseOfTheDay } from "../lib/verse-of-the-day";

const first = verseOfTheDay("2026-12-21");
const again = verseOfTheDay("2026-12-21");
const next = verseOfTheDay("2026-12-22");
assert.ok(first && again && next);
assert.deepEqual(first, again);
assert.notEqual(`${first.bookSlug}:${first.chapter}:${first.verse}`, `${next.bookSlug}:${next.chapter}:${next.verse}`);
assert.match(first.href, /^\/read\/[a-z0-9-]+\/[1-9]\d*\?v=[1-9]\d*$/);
assert.equal(verseOfTheDay("December 21"), null);
console.log("Verse of the day stays stable for a UTC date and changes on the next day.");
