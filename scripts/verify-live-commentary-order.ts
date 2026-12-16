import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consistentOrder, watchCommentaryOrder } from "../lib/commentary-order-realtime";

type Row = { project_id?: number | string; verse_id?: number | string; body?: string };
let join: (status: string) => void = () => {};
let update: (payload: { new: Row }) => void = () => {};
let left = false;
const listener = {
  on(kind: string, filters: unknown, cb: typeof update) {
    assert.equal(kind, "postgres_changes");
    assert.deepEqual(filters, { event: "UPDATE", schema: "public", table: "commentaries", filter: "project_id=eq.9" });
    update = cb;
    return this;
  },
  subscribe(cb: typeof join) {
    join = cb;
    return this;
  },
};
const client = {
  channel(name: string) {
    assert.equal(name, "commentary-order:9");
    return listener;
  },
  removeChannel(channel: unknown) {
    assert.equal(channel, listener);
    left = true;
  },
} as unknown as SupabaseClient;
const signals: (number | null)[] = [];
watchCommentaryOrder(client, 0, () => { throw Error("invalid project"); })();
const stop = watchCommentaryOrder(client, 9, verse => signals.push(verse));
join("SUBSCRIBED");
update({ new: { project_id: 9, verse_id: 2, body: "Do not forward payload" } });
update({ new: { project_id: "9", verse_id: "3" } });
update({ new: { project_id: 10, verse_id: 4 } });
update({ new: { project_id: 9, verse_id: "invalid" } });
join("CHANNEL_ERROR");
join("SUBSCRIBED");
stop();
update({ new: { project_id: 9, verse_id: 5 } });
join("SUBSCRIBED");
assert.deepEqual(signals, [null, 2, 3, null]);
assert.equal(left, true);
assert.equal(consistentOrder([1, 2], [2, 1]), true);
assert.equal(consistentOrder([1, 2], [2, 3]), false);
assert.equal(consistentOrder([1, 2], [2, 2]), false);
assert.equal(consistentOrder([1, 2], [1]), false);
console.log("Realtime invalidations, project filter, disconnect, and note roster safety verified.");
