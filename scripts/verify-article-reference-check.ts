import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshArticleReferences } from "../lib/article-reference-check";

type Row = { id: number; title: string | null };
/** Answers only for project 9, as row security does for anything the writer cannot read. */
function database(rows: Row[], failed = false) {
  const asked: unknown[] = [];
  const client = { from: (table: string) => ({ select: () => ({ eq: (column: string, project: number) => ({ in: async (_: string, ids: number[]) => {
    asked.push([table, column, project, ids]);
    return failed ? { data: null, error: { code: "x" } } : { data: project === 9 ? rows.filter(row => ids.includes(row.id)) : [], error: null };
  } }) }) }) };
  return { client: client as unknown as SupabaseClient, asked };
}
const reference = (articleId: number, label: string) => ({ type: "articleReference", attrs: { articleId, label } });
const doc = (...content: { type: string }[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });

async function verify() {
  const { client, asked } = database([{ id: 7, title: " New title " }, { id: 8, title: null }]);
  assert.equal(await refreshArticleReferences(client, 9, doc({ type: "text" }), "article"), null);
  assert.equal(asked.length, 0, "no reference, no request");
  const written = doc(reference(7, "Old"), reference(8, "Old"), reference(7, "Forged"));
  assert.equal(await refreshArticleReferences(client, 9, written, "article"), null);
  assert.deepEqual(written, doc(reference(7, "New title"), reference(8, "Untitled article"), reference(7, "New title")));
  assert.deepEqual(asked, [["chapter_intro_articles", "project_id", 9, [7, 8]]], "one request, inside the project");
  assert.match((await refreshArticleReferences(client, 9, doc(reference(12, "Gone")), "article"))!, /“Gone” is no longer available/);
  assert.match((await refreshArticleReferences(client, 10, doc(reference(7, "Mine")), "note"))!, /“Mine” is no longer available/);
  const many = (count: number, id: (n: number) => number) => doc(...Array.from({ length: count }, (_, n) => reference(id(n), "a")));
  assert.match((await refreshArticleReferences(client, 9, many(51, n => n + 1), "note"))!, /50 different article references in one note/);
  assert.match((await refreshArticleReferences(client, 9, many(101, () => 7), "article"))!, /100 article references in one article/);
  assert.match((await refreshArticleReferences(database([], true).client, 9, doc(reference(7, "a")), "article"))!, /could not be checked/);
  console.log("Article references stay inside the project, show current titles and name what is missing.");
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
