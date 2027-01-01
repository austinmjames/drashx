// #60: whose order is shown, and in which order changes are saved. Every request waits until the test answers it.
import assert from "node:assert/strict";
import { createRankingStore, type RankingReply } from "../lib/text-ranking-store";

type Open = { method: string; path: string; body: Record<string, unknown>; answer: (status: number, body?: unknown) => Promise<void>; fail: () => Promise<void> };
const settle = () => new Promise<void>(done => setTimeout(done, 0));
function setup(blocked = false) {
  const disk = new Map<string, string>(), open: Open[] = [];
  const guard = () => { if (blocked) throw Error("blocked"); };
  const store = createRankingStore({
    announce: () => {},
    storage: () => ({ getItem: key => { guard(); return disk.get(key) ?? null; }, setItem: (key, value) => { guard(); disk.set(key, value); } }),
    send: (method, path, body) => new Promise<RankingReply>((resolve, reject) => open.push({ method, path, body: (body ?? {}) as Record<string, unknown>,
      answer: (status, reply) => { resolve({ status, body: reply }); return settle(); }, fail: () => { reject(Error("offline")); return settle(); } })),
  });
  return { store, disk, open };
}
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
const nt = { kind: "translation", category: "new-testament" } as const, mine = { ...nt, project: "mine" };
const row = (editions: string[], revision = 1) => ({ category: "new-testament", kind: "translation", editions, revision });
const all = (account: string, ...rankings: unknown[]) => ({ account, rankings });

const cases: Record<string, () => Promise<void>> = {
  async "A, then a guest, then B with nothing saved"() {
    const { store, disk, open } = setup();
    store.want(); store.setAccount(A);
    await open[0].answer(200, all(A, row(["luther-1912"], 4)));
    assert.deepEqual(store.read(nt), ["luther-1912"]);
    store.setAccount(null); assert.deepEqual(store.read(nt), []); assert.equal(disk.size, 0, "an account's order never reaches the browser's storage");
    store.choose(nt, 0, "asv"); assert.deepEqual(store.read(nt), ["asv"]); assert.equal(open.length, 1, "a guest's order is never sent");
    store.setAccount(B); assert.deepEqual(store.read(nt), []);
    await open[1].answer(200, all(B)); assert.deepEqual(store.read(nt), []);
    store.setAccount(null); assert.deepEqual(store.read(nt), ["asv"]);
  },
  async "answers meant for the last account"() {
    const { store, open } = setup();
    store.want(); store.setAccount(A); store.setAccount(B);
    await open[0].answer(200, all(A, row(["luther-1912"]))); assert.deepEqual(store.read(nt), []);
    await open[1].answer(200, all(B));
    store.choose(nt, 0, "asv"); store.setAccount(A); await open[2].answer(200, { revision: 1 });
    assert.deepEqual(store.read(nt), []);
    // Another tab signed in as B: the answer names someone else and is not used.
    await open[3].answer(200, all(B, row(["asv"])));
    assert.deepEqual(store.read(nt), []); assert.equal(store.problem([nt]), "account");
    store.choose(nt, 0, "asv"); assert.deepEqual(store.read(nt), []); assert.equal(open.length, 4);
  },
  async "fast choices are saved one at a time, the last one last"() {
    const { store, open } = setup();
    store.want(); store.setAccount(A); await open[0].answer(200, all(A, row(["asv"], 7)));
    for (const edition of ["luther-1912", "segond-1910", "asv"]) store.choose(nt, 0, edition);
    assert.equal(open.length, 2); assert.deepEqual([open[1].body.editions, open[1].body.revision], [["luther-1912"], 7]);
    await open[1].answer(200, { revision: 8 });
    assert.equal(open.length, 3); assert.deepEqual([open[2].body.editions, open[2].body.revision], [["asv"], 8]);
    await open[2].answer(200, { revision: 9 });
    assert.equal(open.length, 3); assert.deepEqual(store.read(nt), ["asv"]); assert.equal(store.problem([nt]), null);
  },
  async "a choice made before the saved order arrived changes that order"() {
    const { store, open } = setup();
    store.want(); store.choose(nt, 0, "segond-1910"); store.setAccount(A); assert.deepEqual(store.read(nt), ["segond-1910"]);
    await open[0].answer(200, all(A, row(["luther-1912", "asv"], 2)));
    assert.deepEqual([open[1].body.editions, open[1].body.revision], [["segond-1910", "asv"], 2]);
    const guest = setup(); guest.store.choose(nt, 0, "asv"); guest.store.setAccount(null);
    assert.deepEqual(guest.store.read(nt), ["asv"]); assert.equal(guest.open.length, 0);
  },
  async "a failed save is said, kept and repeated; a newer order saved elsewhere stays"() {
    const { store, open } = setup();
    store.want(); store.setAccount(A); await open[0].answer(200, all(A));
    store.choose(nt, 0, "asv"); await open[1].fail(); assert.equal(store.problem([nt]), "save"); assert.deepEqual(store.read(nt), ["asv"]);
    store.retry([nt]); assert.equal(store.problem([nt]), null); await open[2].answer(503); assert.equal(store.problem([nt]), "save");
    store.retry([nt]); await open[3].answer(409, { revision: 5, editions: ["luther-1912"] });
    assert.equal(store.problem([nt]), "changed"); assert.deepEqual(store.read(nt), ["luther-1912"]);
    store.choose(nt, 0, "asv"); assert.equal(open[4].body.revision, 5); await open[4].answer(200, { revision: 6 }); assert.equal(store.problem([nt]), null);
  },
  async "nothing is saved over an order that could not be read"() {
    const { store, open } = setup();
    store.want(); store.setAccount(A); await open[0].answer(503); assert.equal(store.problem([nt]), "load");
    store.choose(nt, 0, "asv"); assert.equal(open[1].method, "GET"); await open[1].fail(); assert.equal(open.length, 2); assert.equal(store.problem([nt]), "load");
    store.retry([nt]); await open[2].answer(200, all(A, row(["luther-1912"], 3))); assert.deepEqual([open[3].method, open[3].body.revision], ["PUT", 3]);
  },
  async "losing a project clears its order only, losing the session clears all"() {
    const { store, open } = setup();
    store.want(); store.want("mine"); store.setAccount(A);
    await open[0].answer(200, all(A, row(["asv"]))); await open[1].answer(200, all(A, row(["luther-1912"])));
    assert.deepEqual(store.read(mine), ["luther-1912"]);
    store.choose(mine, 0, "segond-1910"); await open[2].answer(404);
    assert.deepEqual([store.read(mine), store.problem([mine]), store.read(nt), store.problem([nt])], [[], "access", ["asv"], null]);
    store.choose(nt, 0, "segond-1910"); await open[3].answer(401); assert.deepEqual([store.read(nt), store.problem([nt])], [[], "account"]);
  },
  async "blocked storage, and a guest's older choice for one book"() {
    const { store } = setup(true); store.setAccount(null); store.choose(nt, 0, "asv"); assert.deepEqual(store.read(nt), ["asv"]);
    const old = setup(), slot = { ...nt, earlierKey: "old" }; old.disk.set("old", "asv");
    old.store.setAccount(null); assert.deepEqual(old.store.read(slot), ["asv"]);
    old.store.setAccount(A); assert.deepEqual(old.store.read(slot), [], "an account does not take it over");
  },
};
async function main() {
  for (const [name, run] of Object.entries(cases)) await run().catch(problem => { console.error(name); throw problem; });
  console.log(`Text ranking store PASS (${Object.keys(cases).length})`);
}
main().catch(problem => { console.error(problem); process.exit(1); });
