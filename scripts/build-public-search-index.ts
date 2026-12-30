import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { normalizeScriptureQuery } from "../lib/scripture-search";
import type { BookFile, TextCatalog } from "./text-types";

const sourceDir = path.join(process.cwd(),"data/texts");
const output = path.join(process.cwd(),"server-data/scripture-search-en-v1.json.gz");
const rawCatalog = readFileSync(path.join(sourceDir,"catalog.json"));
const catalog = JSON.parse(rawCatalog.toString("utf8")) as TextCatalog;
const rows = catalog.books.map(book => {
  const file = JSON.parse(readFileSync(path.join(sourceDir,book.work,book.slug+".json"),"utf8")) as BookFile;
  if (file.slug !== book.slug || file.verses.length !== book.verses) throw new Error("Public search source/catalog mismatch: "+book.slug);
  return [book.slug, file.verses.map(verse => normalizeScriptureQuery(`${verse.original} ${verse.translation}`.trim()))];
});
const payload = {version:1,catalogSha256:createHash("sha256").update(rawCatalog).digest("hex"),commit:process.env.VERCEL_GIT_COMMIT_SHA ?? null,rows};
mkdirSync(path.dirname(output),{recursive:true});
// An interrupted build cannot leave a partial index.
writeFileSync(output+".tmp",gzipSync(JSON.stringify(payload)));
renameSync(output+".tmp",output);
console.log("Generated private-to-server public-text index:", rows.length, "books");
