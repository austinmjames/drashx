export const EXPORT_CREDIT_ROLES = {
  author: "Author",
  editor: "Editor",
  translator: "Translator",
  publisher: "Publisher",
  other: "Other",
} as const;

export type ExportCreditRole = keyof typeof EXPORT_CREDIT_ROLES;
export type ExportCredit = { name: string; role: ExportCreditRole; customRole?: string };

export const EXPORT_CREDIT_LIMIT = 12;
export const EXPORT_CREDIT_NAME_LIMIT = 250;
export const EXPORT_CREDIT_CUSTOM_ROLE_LIMIT = 80;

function isCreditRole(value: unknown): value is ExportCreditRole {
  return typeof value === "string" && Object.hasOwn(EXPORT_CREDIT_ROLES, value);
}

export function parseExportCredits(value: unknown): ExportCredit[] | null {
  if (!Array.isArray(value) || value.length > EXPORT_CREDIT_LIMIT) return null;
  const items: ExportCredit[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const { name, role, customRole } = row as Record<string, unknown>;
    if (!isCreditRole(role) || typeof name !== "string" || name.length > EXPORT_CREDIT_NAME_LIMIT || !name.trim()) return null;
    if (role === "other") {
      if (typeof customRole !== "string" || customRole.length > EXPORT_CREDIT_CUSTOM_ROLE_LIMIT || !customRole.trim()) return null;
      items.push({ name: name.trim(), role, customRole: customRole.trim() });
    } else {
      items.push({ name: name.trim(), role });
    }
  }
  return items;
}

export function legacyExportCredits(fields: Record<"author" | "translator" | "publisher", string>): ExportCredit[] {
  return (["author", "translator", "publisher"] as const).flatMap(role => {
    const name = fields[role].trim();
    return name ? [{ name, role }] : [];
  });
}

export function exportCreditLabel({ role, customRole }: ExportCredit): string {
  return role === "other" ? customRole || "Contributor" : EXPORT_CREDIT_ROLES[role];
}
