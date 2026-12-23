export type ProjectDetailField = "title" | "description";
export type ProjectDetailSnapshot = { value: string; revision: string };
export type ProjectDetailResult =
  | { ok: true; snapshot: ProjectDetailSnapshot }
  | { ok: false; kind: "invalid" | "conflict" | "error"; message: string; snapshot?: ProjectDetailSnapshot };

export function normalizeProjectDetail(field: ProjectDetailField, raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (field === "title") return value && [...value].length <= 200 && !/[\r\n]/.test(value) ? value : null;
  return [...value].length <= 10000 ? value : null;
}
