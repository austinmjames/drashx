/** The largest table an article can hold (#284). `private.article_doc_text` enforces the same numbers. */
export const TABLE_COLUMNS = 8, TABLE_ROWS = 50;

type Cell = { type: string };
type Row = { type: string; content?: Cell[] };
/** A table is whole when every row has the same cells and it stays inside the limits. */
export function validTable(rows: readonly Row[]) {
  const columns = rows[0]?.content?.length ?? 0;
  return rows.length > 0 && rows.length <= TABLE_ROWS && columns > 0 && columns <= TABLE_COLUMNS && rows.every(row => row.content?.length === columns);
}
