-- #332: a project icon can have a frame inside its shape and a small accent. It has no colors: it is
-- drawn in the text color, and fill is 'none' or 'solid' (a filled shape with inverted lines). The styles (ink) are gone.
--
-- Impact: project_badges gains frame and accent ("none" for icons saved before) and loses ink; a dark icon becomes
-- 'solid', every other one 'none'. Published copies change the same way, so they still match and nobody has to
-- publish again. Nothing is unpublished.
-- Order: after 20261225140000, then release the matching app right away. In between, projects show their automatic icon
-- and an icon cannot be saved.
-- Undo: set fill to 'gray', add ink ('line') back as text not null with the check from 20261225140000, drop frame
--   and accent, put that file's function back, and change the same keys in private.project_publications.badge. Colors,
--   frames and accents people had chosen would be lost.
begin;
-- The trigger that copies a saved icon to its public page needs a signed-in owner; the copies are changed below instead.
alter table public.project_badges disable trigger sync_public_project_badge;
update public.project_badges set fill=case when ink='solid' and shape<>'none' then 'solid' else 'none' end;
alter table public.project_badges enable trigger sync_public_project_badge;
alter table public.project_badges
 drop column ink,
 alter column fill set default 'none',
 add column frame text not null default 'none' constraint project_badges_frame_check check (frame ~ '^[a-z0-9-]{1,32}$'),
 add column accent text not null default 'none' constraint project_badges_accent_check check (accent ~ '^[a-z0-9-]{1,32}$');
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'frame',frame,'accent',accent,'fill',fill,'symbol',symbol,'letter',letter)
 from public.project_badges where project_id=p_project
$$;
update private.project_publications set badge=(badge-'ink')||jsonb_build_object('frame','none','accent','none','fill',case when badge->>'ink'='solid' and badge->>'shape'<>'none' then 'solid' else 'none' end)
 where badge is not null;
commit;
