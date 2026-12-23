# #182 — private project timelines

Independent implementation candidate on d56b1f4. No catalog source changed. The existing
research workspace remains read-only and unchanged; project authors create private timeline
copies from its seven attributed historical events and seven undated Scripture sequences.

- Capability: `DRASHX_PROJECT_TIMELINES_ENABLED=1` and private
  `project_timeline_controls.enabled=true`. Both default off; separate approval and protected
  QA are required before activation. Sign-in, project membership, legal acceptance for writes,
  and existing owner/admin/full-editor authority are checked by SQL. Other members are read-only.
- Route `/projects/[slug]/timelines` (link in project settings integrated separately). Create,
  rename, remove with confirmation; add, edit, remove or import catalog event; add alternative
  opinion with explicit comparison group; show one/several/all. Cancel never saves. Drafts
  retained after errors; revision CAS rejects lost updates. Timeline size capped at 20 per
  project, 100 events per timeline, bounded field lengths. No manuscript, catalog or other
  project can be modified through these RPCs.
- Imported catalog ID points to the unchanged source and original recorded date; user-authored
  fields and dates are separate. Undated events remain undated. Negative modern years display
  BCE, positive CE, no year zero. Explicit author-entered Hebrew AM year is shown as such;
  Gregorian-only dates may show a clearly labeled proleptic approximate Hebrew year range,
  not exact historical conversion. No unsupported religion-specific calendars or guessed dates.
- SQL/browser synthetic tests exercise gate, role, cross-project, legal and revision behavior;
  browser checks contact-free localhost at mobile/tablet/desktop sizes. No production data used.
- Book export/inclusion and individually consented public snapshots are separate follow-up
  integration; no private artifacts published by this slice. Religion-specific calendar event
  sources require source verification and are not invented here.
