export const EXPORT_CREDIT_ROLES = {
  author: "Author",
  editor: "Editor",
  translator: "Translator",
  contributor: "Contributor",
  publisher: "Publisher",
  other: "Other",
} as const;

export type ExportCreditRole = keyof typeof EXPORT_CREDIT_ROLES;
export type ExportCredit = { name: string; role: ExportCreditRole; customRole?: string; contributorId?: string };

export const EXPORT_CREDIT_LIMIT = 12;
export const EXPORT_LINKED_CREDIT_LIMIT = 500;
export const contributorIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EXPORT_CREDIT_NAME_LIMIT = 250;
export const EXPORT_CREDIT_CUSTOM_ROLE_LIMIT = 80;

function isCreditRole(value: unknown): value is ExportCreditRole {
  return typeof value === "string" && Object.hasOwn(EXPORT_CREDIT_ROLES, value);
}

export function parseExportCredits(value: unknown): ExportCredit[] | null {
  if (!Array.isArray(value) || value.length > EXPORT_CREDIT_LIMIT+EXPORT_LINKED_CREDIT_LIMIT) return null;
  const items: ExportCredit[] = [];
  const linked=new Set<string>();
  let manual=0;
  for (const row of value) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const { name, role, customRole, contributorId } = row as Record<string, unknown>;
    if (!isCreditRole(role) || typeof name !== "string" || name.length > EXPORT_CREDIT_NAME_LIMIT) return null;
    const id=typeof contributorId==="string"&&contributorIdPattern.test(contributorId)?contributorId.toLowerCase():undefined;
    if(contributorId!==undefined&&!id)return null;
    if(id){if(linked.has(id)||linked.size>=EXPORT_LINKED_CREDIT_LIMIT)return null;linked.add(id);}
    else if(!name.trim()||++manual>EXPORT_CREDIT_LIMIT)return null;
    if (role === "other") {
      if (typeof customRole !== "string" || customRole.length > EXPORT_CREDIT_CUSTOM_ROLE_LIMIT || !customRole.trim()) return null;
      items.push({ name: name.trim(), role, customRole: normalizeCreditRole(customRole), ...(id?{contributorId:id}:{}) });
    } else {
      items.push({ name: name.trim(), role, ...(id?{contributorId:id}:{}) });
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

/** No project-global role dictionary: only currently present rows contribute
 * custom suggestions. Canonical standard roles are always available. */
export const STANDARD_CREDIT_ROLES=(["author","editor","translator","contributor","publisher"] as const);
export function normalizeCreditRole(value:string):string{return value.trim().replace(/\s+/gu," ").normalize("NFC");}
export function creditRoleKey(value:string):string{return normalizeCreditRole(value).toLowerCase();}
export function editableCreditRole(credit:ExportCredit):string{return credit.role==="other"?credit.customRole??"":EXPORT_CREDIT_ROLES[credit.role];}
export function creditRoleFromText(value:string,commit=false):Pick<ExportCredit,"role"|"customRole">{
 const normalized=commit?normalizeCreditRole(value):value;
 const standard=STANDARD_CREDIT_ROLES.find(role=>commit?creditRoleKey(EXPORT_CREDIT_ROLES[role])===creditRoleKey(normalized):EXPORT_CREDIT_ROLES[role]===normalized);
 return standard?{role:standard}:{role:"other",customRole:normalized};
}
export function creditRoleSuggestions(credits:readonly ExportCredit[]):string[]{
 const values: string[]=STANDARD_CREDIT_ROLES.map(role=>EXPORT_CREDIT_ROLES[role]);
 const keys=new Set(values.map(creditRoleKey));
 for(const row of credits){
  const role=normalizeCreditRole(editableCreditRole(row)),key=creditRoleKey(role);
  if(key&&!keys.has(key)){keys.add(key);values.push(role);}
 }
 return values;
}
