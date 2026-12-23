import assert from "node:assert/strict";
import { hasComplimentaryProjectPro, ownedProjectProClaim } from "../lib/project-plan";

import { proPricing, annualEquivalentUsd, annualDiscountMonths, annualSavingsUsd } from "../lib/plan-preview";

assert.deepEqual(proPricing, { monthlyUsd: 12, annualUsd: 120, basis: "author" });
assert.equal(annualEquivalentUsd, 10);
assert.equal(annualSavingsUsd, 24);
assert.equal(annualDiscountMonths, 2);

const ownerId = "owner";
const granted = { id: ownerId, app_metadata: { [ownedProjectProClaim]: true } };
const unverifiedClaim = { id: ownerId, user_metadata: { [ownedProjectProClaim]: true } };
const stringClaim = { id: ownerId, app_metadata: { [ownedProjectProClaim]: "true" } };
const revoked = { id: ownerId, app_metadata: { [ownedProjectProClaim]: false } };
assert.equal(hasComplimentaryProjectPro(granted, ownerId, "owner"), true);
assert.equal(hasComplimentaryProjectPro(granted, "someone-else", "owner"), false);
assert.equal(hasComplimentaryProjectPro(granted, ownerId, "editor"), false);
assert.equal(hasComplimentaryProjectPro(granted, ownerId, "viewer"), false);
assert.equal(hasComplimentaryProjectPro(null, ownerId, "owner"), false);
assert.equal(hasComplimentaryProjectPro({ id: ownerId }, ownerId, "owner"), false);
assert.equal(hasComplimentaryProjectPro(unverifiedClaim, ownerId, "owner"), false);
assert.equal(hasComplimentaryProjectPro(stringClaim, ownerId, "owner"), false);
assert.equal(hasComplimentaryProjectPro(revoked, ownerId, "owner"), false);
console.log("Complimentary Pro applies only to the verified owner’s own projects.");
