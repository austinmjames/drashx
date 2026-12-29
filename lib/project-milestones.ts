/** Pure project milestone policy. Derived from retained work, not browsing
 * events or inferred book completion. Unknown permissions/data fail closed. */
export const projectMilestoneKinds = ["support", "collaborate", "share"] as const;
export type ProjectMilestoneKind = typeof projectMilestoneKinds[number];
export type ProjectMilestoneAction = "invite" | "publish" | "support" | "share";
export type ProjectMilestone = { kind: ProjectMilestoneKind; actions: ProjectMilestoneAction[] };
export function decodeDueMilestones(raw: unknown): ProjectMilestoneKind[] | null {
  if (!Array.isArray(raw) || raw.some(value => !projectMilestoneKinds.includes(value))) return null;
  return Array.from(new Set(raw));
}
export function projectMilestone(input: {
  isOwner: boolean; isAdmin: boolean; ageDays: number; commentaries: number;
  articles: number; translated: number; memberCount: number | null;
  canPublish: boolean; isPublic: boolean; supportMissing: boolean; canShare: boolean;
  due: readonly ProjectMilestoneKind[];
}): ProjectMilestone | null {
  if (!input.isAdmin || ![input.ageDays, input.commentaries, input.articles, input.translated]
    .every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  if (input.commentaries >= 30 && input.due.includes("support")) {
    if (input.isOwner && !input.isPublic && input.canPublish) return {kind:"support",actions:["publish"]};
    if (input.isPublic && input.supportMissing) return {kind:"support",actions:["support"]};
  }
  if (input.isOwner && input.ageDays >= 7 && input.commentaries + input.articles + input.translated >= 3
      && input.due.includes("collaborate")) {
    const actions: ProjectMilestoneAction[] = [];
    if (input.memberCount === 1) actions.push("invite");
    if (!input.isPublic && input.canPublish) actions.push("publish");
    if (actions.length) return {kind:"collaborate",actions};
  }
  if (input.isOwner && input.commentaries >= 10 && input.canShare && input.due.includes("share")) {
    return {kind:"share",actions:["share"]};
  }
  return null;
}

export function projectAgeDays(createdAt:string,now=Date.now()):number {
  return Math.floor((now-Date.parse(createdAt))/86400000);
}
