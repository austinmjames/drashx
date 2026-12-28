import assert from "node:assert/strict";
import { badgesFromForm, decodeBadgeChoices, decodeProfileBadges } from "../lib/profile-badges";
import { decodeVipAccounts } from "../lib/site-admin";
// Always the same order, and one odd value hides them all rather than guessing.
assert.deepEqual(decodeProfileBadges(["pro", "founder"]), ["founder", "pro"]);
for (const bad of [null, "pro", { 0: "pro" }, ["pro", "admin"], [1]]) assert.deepEqual(decodeProfileBadges(bad), []);
assert.deepEqual(decodeBadgeChoices([{ badge: "vip", shown: true }, { badge: "founder", shown: false }]), [{ badge: "founder", shown: false }, { badge: "vip", shown: true }]);
assert.deepEqual(decodeBadgeChoices([]), []);
for (const bad of [null, {}, [null], [{ badge: "vip" }], [{ badge: "owner", shown: true }]]) assert.equal(decodeBadgeChoices(bad), null);
const form = new FormData(); form.set("badge_pro", "on"); form.set("badge_owner", "on"); form.set("badge_staff", "on");
assert.deepEqual(badgesFromForm(form), ["staff", "pro"]);
assert.equal(decodeVipAccounts([{ handle: "synthetic-one", name: "Synthetic", avatar: null }])?.[0].handle, "synthetic-one");
assert.deepEqual(decodeVipAccounts([]), []);
for (const bad of [null, [null], ["a"]]) assert.equal(decodeVipAccounts(bad), null);
console.log("Profile badge decoding passed.");
