import { createHash } from "node:crypto";

export async function confirmAnalyticsPublication(client, {rendered, reviewed, load}) {
  if (!reviewed || !rendered || rendered.version !== reviewed.version ||
      rendered.publishedAt !== reviewed.publishedAt || rendered.title !== reviewed.title ||
      createHash("sha256").update(rendered.body, "utf8").digest("hex") !== reviewed.sha256) return false;
  // The loader returns only an exact, fully verified current required row.
  return await load(client, [reviewed]) === reviewed;
}
