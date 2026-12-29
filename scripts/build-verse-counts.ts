/** Writes data/versification/counts.json: the last verse of each chapter, for checking typed references (#200).
 * Run: npx tsx scripts/build-verse-counts.ts (add --check to compare without writing). */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Verse numbers in common English editions that the bundled text joins to another verse.
const ALSO_NUMBERED: Record<string, number> = { "Acts.19": 41, "Rom.16": 27, "2Cor.13": 14, "Rev.12": 18 };
const file = "data/versification/counts.json";
const counts: Record<string, number[]> = {};
for (const folder of ["tanakh", "nt"]) for (const name of readdirSync(`data/texts/${folder}`).sort()) {
  const book = JSON.parse(readFileSync(`data/texts/${folder}/${name}`, "utf8")) as { osis: string; verses: { chapter: number; number: number }[] };
  const chapters: number[] = [];
  for (const verse of book.verses) chapters[verse.chapter - 1] = Math.max(chapters[verse.chapter - 1] ?? 0, verse.number);
  counts[book.osis] = Array.from(chapters, (last, i) => {
    if (!last) throw new Error(`${book.osis} ${i + 1} has no verses`);
    return Math.max(last, ALSO_NUMBERED[`${book.osis}.${i + 1}`] ?? 0);
  });
}
const text = `{\n${Object.entries(counts).map(([osis, row]) => `"${osis}":${JSON.stringify(row)}`).join(",\n")}\n}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== text) throw new Error("Verse counts are out of date. Run scripts/build-verse-counts.ts.");
  console.log("verse counts match the bundled texts");
} else writeFileSync(file, text);
