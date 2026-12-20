export type WritingGoalScope = { accountId: string; projectId: number; kind: "commentary" | "article" };
export const maxWritingGoal = 100000;
export function writingGoalKey({ accountId, projectId, kind }: WritingGoalScope): string {
  return ['drashx:writing-goal:v1', encodeURIComponent(accountId), projectId, kind].join(':');
}
export function parseWritingGoal(value: string | null): number | null {
  const input = value?.trim() ?? "";
  if (!/^[0-9]{1,6}$/.test(input)) return null;
  const n = Number(input);
  return n >= 1 && n <= maxWritingGoal ? n : null;
}
