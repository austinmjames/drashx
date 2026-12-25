-- #332: a project icon can have a frame inside its shape and a small accent, and no longer has colors. It is drawn in
-- the text color: dark in light mode, light in dark mode.
--
-- Impact: project_badges gains frame and accent ("none" for icons saved before) and loses fill and ink. Published copies
-- change the same way, so they still match and nobody has to publish again. Nothing is unpublished.
-- Order: after 20261225140000, then release the matching app right away. In between, projects show their automatic icon
-- and an icon cannot be saved.
-- Undo: add fill ('gray') and ink ('line') back as text not null with the checks from 20261225140000, drop frame and
--   accent, put that file's function back, and set the same keys in private.project_publications.badge. Colors, frames
--   and accents people had chosen would be lost.
begin;
alter table public.project_badges
 drop column fill, drop column ink,
 add column frame text not null default 'none' constraint project_badges_frame_check check (frame ~ '^[a-z0-9-]{1,32}$'),
 add column accent text not null default 'none' constraint project_badges_accent_check check (accent ~ '^[a-z0-9-]{1,32}$');
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'frame',frame,'accent',accent,'symbol',symbol,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
update private.project_publications set badge=(badge-'fill'-'ink')||'{"frame":"none","accent":"none"}' where badge is not null;
commit;
