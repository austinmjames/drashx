-- Workspace defaults remain protected by the existing projects RLS policies.
alter table public.projects
  add column export_settings jsonb not null default '{}'::jsonb
  check (jsonb_typeof(export_settings) = 'object');
