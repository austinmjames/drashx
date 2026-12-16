import type { ProjectPermission } from "./project-access";

type PostAccess = { isAdmin: boolean; allows(permission: ProjectPermission): boolean };
type OwnPostPermission =
  | "edit_commentary" | "delete_commentary"
  | "edit_replies" | "delete_replies" | "resolve_replies";

export function canChangeProjectPost(access: PostAccess, permission: OwnPostPermission, authorId: string, actorId: string): boolean {
  return access.isAdmin || (authorId === actorId && access.allows(permission));
}

export function canReorderProjectCommentary(access: PostAccess, authors: readonly string[], actorId: string): boolean {
  return access.isAdmin ||
    (authors.length > 0 && access.allows("edit_commentary") && authors.every(author => author === actorId));
}

export function canDeleteProjectCommentary(access: PostAccess, authorId: string, actorId: string, replyAuthors: readonly string[]): boolean {
  return access.isAdmin ||
    (canChangeProjectPost(access, "delete_commentary", authorId, actorId) && replyAuthors.every(author => author === actorId));
}
