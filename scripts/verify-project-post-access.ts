import assert from "node:assert/strict";
import { projectAccessFor } from "../lib/project-access";
import { canChangeProjectPost, canDeleteProjectCommentary, canReorderProjectCommentary } from "../lib/project-post-access";

const author = "author", other = "other";
const editor = projectAccessFor({ role: "editor", access_level: "full_editor" });
const admin = projectAccessFor({ role: "viewer", access_level: "admin" });
const owner = projectAccessFor({ role: "owner" });
const consultant = projectAccessFor({ role: "viewer", access_level: "reply_only" });
const viewer = projectAccessFor({ role: "viewer", access_level: "read_only" });
const custom = projectAccessFor({ role: "viewer", access_level: "custom", permissions: ["edit_translation", "resolve_replies"] });

assert.equal(canChangeProjectPost(editor, "edit_commentary", author, author), true);
assert.equal(canChangeProjectPost(editor, "edit_commentary", other, author), false);
assert.equal(canChangeProjectPost(editor, "resolve_replies", author, author), true);
assert.equal(canChangeProjectPost(editor, "resolve_replies", other, author), false);
assert.equal(canChangeProjectPost(consultant, "edit_replies", author, author), true);
assert.equal(canChangeProjectPost(consultant, "edit_replies", other, author), false);
assert.equal(canChangeProjectPost(consultant, "resolve_replies", author, author), false);
assert.equal(canChangeProjectPost(viewer, "edit_replies", author, author), false);
assert.equal(custom.allows("edit_translation"), true);
assert.equal(custom.allows("add_commentary"), false);
assert.equal(canChangeProjectPost(custom, "resolve_replies", author, author), true);
assert.equal(canChangeProjectPost(custom, "resolve_replies", other, author), false);
assert.equal(canChangeProjectPost(admin, "edit_replies", other, author), true);
assert.equal(canChangeProjectPost(admin, "resolve_replies", other, author), true);
assert.equal(canChangeProjectPost(owner, "delete_replies", other, author), true);
assert.equal(canDeleteProjectCommentary(editor, author, author, []), true);
assert.equal(canDeleteProjectCommentary(editor, author, author, [author]), true);
assert.equal(canDeleteProjectCommentary(editor, author, author, [author, other]), false);
assert.equal(canDeleteProjectCommentary(admin, other, author, [author, other]), true);
assert.equal(canReorderProjectCommentary(editor, [author, author], author), true);
assert.equal(canReorderProjectCommentary(editor, [author, other], author), false);
assert.equal(canReorderProjectCommentary(admin, [author, other], author), true);

console.log("Commentary and reply controls respect authorship, custom abilities, and Admin moderation.");
