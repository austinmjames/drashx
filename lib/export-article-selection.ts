import { parseArticleReference } from "./article-reference";

export type ExportArticle = { key: string; title: string; scope: string; referenced: boolean };
export const ARTICLE_FILTERS = [
  {value:"all",label:"All"},
  {value:"referenced",label:"Referenced"},
  {value:"not-referenced",label:"Not referenced"},
] as const;
export type ArticleFilter = typeof ARTICLE_FILTERS[number]["value"];

export function collectArticleTargets(doc: unknown, targets: Set<number>): void {
  const pending = [doc];
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== "object") continue;
    const {type, attrs, content} = node as Record<string,unknown>;
    if (type === "articleReference") {
      const ref = parseArticleReference(attrs);
      if (ref) targets.add(ref.articleId);
    }
    if (Array.isArray(content)) for (const child of content) pending.push(child);
  }
}

export function filterExportArticles(rows: ExportArticle[], filter: ArticleFilter, query = "") {
  const term = query.trim().toLocaleLowerCase();
  return rows.filter(row => (filter === "all" || (filter === "referenced") === row.referenced) &&
    (!term || `${row.title} ${row.scope}`.toLocaleLowerCase().includes(term)));
}

export function parseArticleExclusions(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 2000 || value.some(key =>
    typeof key !== "string" || !/^(?:legacy-project|(?:article|legacy-book|legacy-chapter):[1-9][0-9]{0,15})$/u.test(key))) return null;
  return [...new Set(value as string[])];
}
