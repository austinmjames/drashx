import type { ProjectPermission } from "./project-access";

type PostAccess = { isAdmin: boolean; allows(permission: ProjectPermission): boolean };
type OwnPostPermission =
  | "delete_commentary" | "delete_replies" | "resolve_replies";

/** Authors retain the ability to edit their own text while still in the project. */
export function canEditOwnProjectPost(access: { isMember: boolean }, authorId: string, actorId: string): boolean {
  return access.isMember && Boolean(actorId) && authorId === actorId;
}

export function canEditVersePost(access: { isMember: boolean; isAdmin: boolean }, authorId: string, actorId: string): boolean {
  return canEditOwnProjectPost(access, authorId, actorId) || (access.isMember && access.isAdmin && Boolean(actorId));
}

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
