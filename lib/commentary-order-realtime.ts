import type { SupabaseClient } from "@supabase/supabase-js";

export type CommentaryOrderSignal = (verse: number | null) => void;

export function watchCommentaryOrder(client: SupabaseClient, projectId: number, signal: CommentaryOrderSignal) {
  if (!Number.isSafeInteger(projectId) || projectId < 1) return () => {};
  let closed = false;
  const channel = client.channel(`commentary-order:${projectId}`)
    .on("postgres_changes", {
      event: "UPDATE",
      schema: "public",
      table: "commentaries",
      filter: `project_id=eq.${projectId}`,
    }, ({ new: row }) => {
      if (closed || Number(row.project_id) !== projectId) return;
      const verse = Number(row.verse_id);
      if (Number.isSafeInteger(verse) && verse > 0) signal(verse);
    })
    .subscribe(status => { if (!closed && status === "SUBSCRIBED") signal(null); });
  return () => {
    closed = true;
    void client.removeChannel(channel);
  };
}

export function consistentOrder(local: number[], saved: number[]): boolean {
  if (local.length !== saved.length || new Set(saved).size !== saved.length) return false;
  const expected = new Set(local);
  return saved.every(id => expected.has(id));
}
