import {panelOverrideApplies,panelRefreshDisposition,prunePanelOverrides,clearPanelOverride} from "../lib/commentary-panel-snapshot";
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

// React element identities may change while the actual server revision is
// identical. A newer authoritative snapshot must win; reverting content
// later must not revive a superseded override.
const overlay={baseline:"A",revision:"B",panel:{fixture:true}};
assert.equal(panelRefreshDisposition("A","A","B"),"apply");
assert.equal(panelOverrideApplies(overlay,"A"),true);
assert.equal(panelRefreshDisposition("A","B","B"),"authoritative");
assert.equal(panelRefreshDisposition("A","A","A"),"authoritative");
const another={"Gen.1.5":overlay,"Gen.1.6":overlay};
assert.deepEqual(clearPanelOverride(another,"Gen.1.5"),{"Gen.1.6":overlay});
assert.equal(clearPanelOverride(another,"Gen.1.7"),another);
assert.equal(panelOverrideApplies(overlay,"B"),false);
assert.equal(panelRefreshDisposition("A","C","B"),"stale");
assert.equal(panelRefreshDisposition("A",undefined,"B"),"stale");
assert.equal(panelOverrideApplies(overlay,"C"),false);
const overrides={"Gen.1.5":overlay};
assert.equal(prunePanelOverrides(overrides,{"Gen.1.5":"A"}),overrides);
const pruned=prunePanelOverrides(overrides,{"Gen.1.5":"C"});
assert.deepEqual(pruned,{});
assert.deepEqual(prunePanelOverrides(pruned,{"Gen.1.5":"A"}),{});
console.log("Semantic commentary panel snapshots: streamed identity replacement, authorization/content invalidation, late response and no override revival PASS");
