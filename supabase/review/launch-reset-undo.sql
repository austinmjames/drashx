-- Undoes 20261225140000, and 20261225150000 if it ran: old avatars, project icons and published icons come back, with the
-- functions and checks they need. Avatars and icons made in the new makers since then are dropped. One transaction.
-- Redeploy the previous app version right after it. Not a migration: run it by hand, and only to go back.
--   psql "$DB" -v ON_ERROR_STOP=1 -f supabase/review/launch-reset-undo.sql
begin;
alter table public.public_profile_drafts disable trigger user;
alter table public.project_badges disable trigger user;

update public.public_profile_drafts set avatar_style=null,show_avatar_public=false,show_avatar_project=false where avatar_style is not null;
delete from private.registration_avatar_pending;
delete from public.project_badges;
update private.project_publications set badge=null where badge is not null;

alter table public.public_profile_drafts drop constraint profile_avatar_style_valid;
alter table private.registration_avatar_pending drop constraint registration_avatar_pending_recipe_check;
alter table public.project_badges drop constraint project_badges_shape_check, drop constraint project_badges_fill_check,
 drop constraint project_badges_symbol_check, drop constraint project_badges_ink_check,
 drop column if exists frame, drop column if exists accent, alter column fill drop default, alter column ink drop default;
do $$ declare r record; begin
 for r in select saved#>>'{}' as body from private.look_before_reset where kind='function' order by name loop execute r.body; end loop;
 for r in select name,saved->>'table' as target,saved->>'rule' as rule from private.look_before_reset where kind='check' order by name loop
  execute format('alter table %s add constraint %I %s',r.target,r.name,r.rule); end loop;
end $$;

update public.public_profile_drafts d set avatar_style=l.saved->'style',show_avatar_public=(l.saved->>'public')::boolean,show_avatar_project=(l.saved->>'project')::boolean
 from private.look_before_reset l where l.kind='avatar' and l.user_id=d.user_id;
insert into private.registration_avatar_pending select r.* from private.look_before_reset l,jsonb_populate_record(null::private.registration_avatar_pending,l.saved) r where l.kind='pending';
insert into public.project_badges select r.* from private.look_before_reset l,jsonb_populate_record(null::public.project_badges,l.saved) r where l.kind='icon';
update private.project_publications p set badge=l.saved from private.look_before_reset l where l.kind='published' and l.project_id=p.project_id;

alter table public.public_profile_drafts enable trigger user;
alter table public.project_badges enable trigger user;
drop table private.look_before_reset;
commit;
