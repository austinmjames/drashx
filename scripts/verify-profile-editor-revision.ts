import assert from "node:assert/strict";
import {emptyDraft} from "../lib/public-profile";
import {profileEditorSnapshot,profileRevisionMatches} from "../lib/profile-editor-revision";
const revision="2026-12-21T04:59:00.000000+00:00";
assert.equal(profileEditorSnapshot(null,true)?.revision,"new");assert.equal(profileEditorSnapshot(undefined,true),null);
assert.equal(profileEditorSnapshot({...emptyDraft,updated_at:revision},true),null,"discovery state missing must fail closed");assert.equal(profileEditorSnapshot({...emptyDraft,updated_at:revision},false)?.revision,revision);
assert.equal(profileEditorSnapshot({...emptyDraft,bio:undefined,search_discoverable:false,updated_at:revision},true),null);
const snapshot=profileEditorSnapshot({...emptyDraft,primary_language:"en",bio:"Saved bio",updated_at:revision,search_discoverable:true},true)!;assert.equal(snapshot.draft.primary_language,"en");assert.equal(snapshot.draft.bio,"Saved bio");assert.equal(snapshot.revision,revision);assert(snapshot.draft.search_discoverable);
const form=new FormData();assert(!profileRevisionMatches(form,{updated_at:revision}));form.set("profile_revision",revision);assert(profileRevisionMatches(form,{updated_at:revision}));assert(!profileRevisionMatches(form,{updated_at:"2026-12-21T05:00:00Z"}));assert(!profileRevisionMatches(form,null));form.set("profile_revision","new");assert(profileRevisionMatches(form,null));assert(!profileRevisionMatches(form,{updated_at:revision}));form.append("profile_revision","new");assert(!profileRevisionMatches(form,null));console.log("Profile draft load and revision fail-closed checks passed.");
