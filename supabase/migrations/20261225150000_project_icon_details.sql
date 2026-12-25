-- #332: a project icon can have a frame inside its shape and a small accent. It is drawn in the text color, with an
-- optional background: fill is 'none' or a color. The three styles (ink) are gone.
--
-- Impact: project_badges gains frame and accent ("none" for icons saved before) and loses ink; an outline-only icon gets
-- no background, others keep their color. Published copies change the same way, so they still match and nobody has to
-- publish again. Nothing is unpublished.
-- Order: after 20261225140000, then release the matching app right away. In between, projects show their automatic icon
-- and an icon cannot be saved.
-- Undo: set fill 'none' to 'gray', add ink ('line') back as text not null with the check from 20261225140000, drop frame
--   and accent, put that file's function back, and change the same keys in private.project_publications.badge. Frames and
--   accents people had chosen would be lost.
begin;
-- The trigger that copies a saved icon to its public page needs a signed-in owner; the copies are changed below instead.
alter table public.project_badges disable trigger sync_public_project_badge;
update public.project_badges set fill='none' where ink='line' or shape='none';
alter table public.project_badges enable trigger sync_public_project_badge;
alter table public.project_badges
 drop column ink,
 add column frame text not null default 'none' constraint project_badges_frame_check check (frame ~ '^[a-z0-9-]{1,32}$'),
 add column accent text not null default 'none' constraint project_badges_accent_check check (accent ~ '^[a-z0-9-]{1,32}$');
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'frame',frame,'accent',accent,'fill',fill,'symbol',symbol,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
update private.project_publications set badge=(badge-'ink')||'{"frame":"none","accent":"none"}'
 ||case when badge->>'ink'='line' or badge->>'shape'='none' then '{"fill":"none"}'::jsonb else '{}'::jsonb end
 where badge is not null;
commit;
