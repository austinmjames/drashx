/** The agreement check on every page: what it may remember, and what it must always read again (#452). */
import assert from "node:assert/strict";
import Module from "node:module";
const load = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
(Module as unknown as { _load: (...args: unknown[]) => unknown })._load = (...args) => args[0] === "server-only" ? {} : load(...args);

type Row = Record<string, unknown>;
async function main() {
  const { loadAcceptanceGateForNavigation: check } = await import("../lib/legal-gate");
  const { documentBody, documentBySlug, requiredDocuments } = await import("../lib/legal");
  const { analyticsNotice } = await import("../lib/privacy-notices");
  const { reviewedAnalyticsPublication: next, reviewedAnalyticsDisclosure } = await import("../lib/analytics-policy-manifest.mjs");
  const bundled = documentBySlug("privacy")!, notice = analyticsNotice(bundled, next, reviewedAnalyticsDisclosure)!;
  const row = { slug: "privacy", version: next.version, published_at: next.publishedAt, title: next.title, body: documentBody(notice), requires_acceptance: true };
  const newest = requiredDocuments().map(doc => ({ slug: doc.slug, version: doc.slug === "privacy" ? next.version : doc.version }));
  let published: Row[] | null = [row], accepted: Row[] | null = newest, documents = 0, acceptances = 0;
  const client = { from(table: string) {
    const answer = () => { if (table === "legal_documents") { documents++; return published ? { data: published, error: null } : { data: null, error: { message: "down" } }; }
      acceptances++; return accepted ? { data: accepted, error: null } : { data: null, error: { message: "down" } }; };
    const query: Row = { then: (done: (value: unknown) => unknown, fail: (error: unknown) => unknown) => Promise.resolve(answer()).then(done, fail) };
    for (const name of ["select", "eq", "order", "limit"]) query[name] = () => query;
    return query;
  } } as never;
  const run = async (want: string, reads: [number, number], label: string) => {
    documents = acceptances = 0; assert.equal((await check(client, "person")).state, want, label); assert.deepEqual([documents, acceptances], reads, label);
  };
  const realNow = Date.now; let shift = 0; Date.now = () => realNow() + shift;

  published = null; await run("unavailable", [2, 2], "an outage is retried once and stays closed");
  published = [row]; await run("current", [1, 1], "a failed read was not remembered");
  await run("current", [0, 1], "the document is remembered; the person's own record is read");
  accepted = []; await run("pending", [1, 2], "a missing agreement is confirmed against a fresh document");
  accepted = null; await run("unavailable", [2, 3], "an unreadable record is never taken as agreed");
  accepted = newest; await run("current", [0, 1], "the document itself was read, so it stays remembered");
  shift = 61_000; await run("current", [1, 1], "after a minute the document is read again");
  Date.now = realNow;
  console.log("Agreement memory: remembers one minute, only confirms, never remembers a failure PASS");
}
void main();
