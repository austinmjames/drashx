-- Remove only the trailing project record from the seeded attribution document.
-- Preserve third-party credits and the original legal-document version and terminal newline.
update public.legal_documents
set body = regexp_replace(
  body,
  $project_record$\n\nProject record\n\nThe same credits are kept in the project record at [^\n]+(\n?)$$project_record$,
  '\1'
)
where slug = 'attributions' and version = '2026-12-14' and not requires_acceptance;
