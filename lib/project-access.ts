export const PROJECT_ACCESS_LEVELS = [
  "admin", "full_editor", "reply_only", "read_only", "custom",
] as const;

export type ProjectAccessLevel = typeof PROJECT_ACCESS_LEVELS[number];
export type EffectiveProjectAccess = ProjectAccessLevel | "owner";

export const PROJECT_PERMISSION_KEYS = [
  "add_commentary", "edit_commentary", "delete_commentary",
  "add_replies", "edit_replies", "delete_replies", "resolve_replies", "edit_translation",
] as const;

export type ProjectPermission = typeof PROJECT_PERMISSION_KEYS[number];

export const PROJECT_ACCESS_LABELS: Record<EffectiveProjectAccess, string> = {
  owner: "Admin",
  read_only: "Viewer",
  reply_only: "Consultant",
  full_editor: "Editor",
  admin: "Admin",
  custom: "Custom",
};

export const PROJECT_PERMISSION_LABELS: Record<ProjectPermission, string> = {
  add_commentary: "Add commentary",
  edit_commentary: "Edit own commentary",
  delete_commentary: "Delete own commentary",
  add_replies: "Add replies",
  edit_replies: "Edit own replies",
  delete_replies: "Delete own replies",
  resolve_replies: "Resolve replies on own commentary",
  edit_translation: "Edit translations",
};

const replies = ["add_replies", "edit_replies", "delete_replies"] as const;
const presets: Record<Exclude<EffectiveProjectAccess, "custom">, readonly ProjectPermission[]> = {
  owner: PROJECT_PERMISSION_KEYS,
  read_only: [],
  reply_only: replies,
  full_editor: PROJECT_PERMISSION_KEYS,
  admin: PROJECT_PERMISSION_KEYS,
};

export function isProjectAccessLevel(value: unknown): value is ProjectAccessLevel {
  return typeof value === "string" && (PROJECT_ACCESS_LEVELS as readonly string[]).includes(value);
}

export function isProjectPermission(value: unknown): value is ProjectPermission {
  return typeof value === "string" && (PROJECT_PERMISSION_KEYS as readonly string[]).includes(value);
}

export function projectAccessLevel(legacyRole: unknown, rawLevel: unknown): EffectiveProjectAccess {
  if (legacyRole === "owner") return "owner";
  if (isProjectAccessLevel(rawLevel)) return rawLevel;
  return rawLevel == null && legacyRole === "editor" ? "full_editor" : "read_only";
}

export function projectPermissions(legacyRole: unknown, rawLevel: unknown, rawPermissions: unknown): readonly ProjectPermission[] {
  const level = projectAccessLevel(legacyRole, rawLevel);
  return level === "custom"
    ? PROJECT_PERMISSION_KEYS.filter((permission) => Array.isArray(rawPermissions) && rawPermissions.includes(permission))
    : presets[level];
}

/** Capability only; ownership and scope of the record must still be enforced separately. */
export function hasProjectPermission(legacyRole: unknown, rawLevel: unknown, rawPermissions: unknown, permission: ProjectPermission) {
  return projectPermissions(legacyRole, rawLevel, rawPermissions).includes(permission);
}

export function canManageProjectMembers(legacyRole: unknown, rawLevel: unknown) {
  return projectAccessLevel(legacyRole, rawLevel) === "owner";
}

export function canEditProjectSettings(legacyRole: unknown, rawLevel: unknown) {
  const level = projectAccessLevel(legacyRole, rawLevel);
  return level === "owner" || level === "admin" || level === "full_editor";
}

export function isProjectAccessSchemaMissing(error: { code?: string } | null) {
  return error?.code === "42703" || error?.code === "PGRST204";
}

export function parseProjectAccess(form: FormData, { allowAdmin }: { allowAdmin: boolean }) {
  const level = form.get("accessLevel");
  if (!isProjectAccessLevel(level) || (level === "admin" && !allowAdmin)) return null;
  const submitted = form.getAll("permissions");
  if (level === "custom" && !submitted.every(isProjectPermission)) return null;
  return {
    access_level: level,
    permissions: level === "custom" ? PROJECT_PERMISSION_KEYS.filter((key) => submitted.includes(key)) : [],
    role: level === "full_editor" ? "editor" as const : "viewer" as const,
  };
}

export function projectAccessFor(membership: { role?: unknown; access_level?: unknown; permissions?: unknown } | null) {
  const level = projectAccessLevel(membership?.role, membership?.access_level);
  const permissions = projectPermissions(membership?.role, membership?.access_level, membership?.permissions);
  return {
    level,
    permissions,
    isMember: membership !== null,
    isOwner: level === "owner",
    isAdmin: level === "owner" || level === "admin",
    canEditProject: canEditProjectSettings(membership?.role, membership?.access_level),
    allows: (permission: ProjectPermission) => permissions.includes(permission),
  };
}
