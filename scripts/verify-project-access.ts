import assert from "node:assert/strict";
import {
  canManageProjectMembers,
  parseProjectAccess,
  projectAccessFor,
  PROJECT_ACCESS_LEVELS,
  PROJECT_PERMISSION_KEYS,
} from "../lib/project-access";

const access = (role: string, access_level?: string, permissions: string[] = []) =>
  projectAccessFor({ role, access_level, permissions });

assert.deepEqual(access("editor").permissions, PROJECT_PERMISSION_KEYS);
assert.ok(access("editor").canEditProject);
assert.ok(!access("viewer").canEditProject);
assert.ok(access("owner").isAdmin);
assert.ok(access("viewer", "admin").canEditProject);
assert.ok(!canManageProjectMembers("viewer", "admin"));
assert.ok(canManageProjectMembers("owner", null));
assert.deepEqual(access("viewer", "reply_only").permissions, ["add_replies", "edit_replies", "delete_replies"]);
assert.deepEqual(PROJECT_ACCESS_LEVELS, ["admin", "full_editor", "reply_only", "read_only", "custom"]);
assert.ok(!access("viewer", "reply_only").allows("edit_translation"));
assert.ok(!access("viewer", "reply_only").canEditProject);
assert.deepEqual(access("viewer", "custom", ["edit_translation", "bad", "edit_translation"]).permissions, ["edit_translation"]);
assert.ok(!access("editor", "unknown").canEditProject);

const form = new FormData();
form.set("accessLevel", "admin");
assert.equal(parseProjectAccess(form, { allowAdmin: false }), null);
assert.deepEqual(parseProjectAccess(form, { allowAdmin: true }), { access_level: "admin", permissions: [], role: "viewer" });
form.set("accessLevel", "full_editor");
assert.equal(parseProjectAccess(form, { allowAdmin: true })?.role, "editor");
form.set("accessLevel", "custom");
form.append("permissions", "edit_translation");
form.append("permissions", "add_replies");
form.append("permissions", "edit_translation");
assert.deepEqual(parseProjectAccess(form, { allowAdmin: false }), { access_level: "custom", permissions: ["add_replies", "edit_translation"], role: "viewer" });
form.append("permissions", "unknown");
assert.equal(parseProjectAccess(form, { allowAdmin: false }), null);

console.log("Verified project access presets, legacy mapping, and owner-only Admin assignment.");
