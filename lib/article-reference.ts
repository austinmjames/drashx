export type ArticleReference = { articleId: number; label: string };

export function parseArticleReference(input: unknown): ArticleReference | null {
  if (!input || typeof input !== "object") return null;
  const { articleId, label } = input as Record<string, unknown>;
  if (typeof articleId !== "number" || !Number.isSafeInteger(articleId) || articleId < 1 ||
      typeof label !== "string") return null;
  const clean = label.replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim();
  return clean && clean.length <= 200 ? { articleId, label: clean } : null;
}

export function projectArticleReferenceHref(project: string, articleId: number) {
  return `/projects/${encodeURIComponent(project)}/articles/${articleId}`;
}
