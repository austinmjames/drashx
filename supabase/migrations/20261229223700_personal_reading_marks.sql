-- #180 account-private reading marks. Disabled until explicit activation.
begin;
create table private.personal_reading_mark_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.personal_reading_mark_controls default values;
alter table private.personal_reading_mark_controls enable row level security;
revoke all on private.personal_reading_mark_controls from public,anon,authenticated,service_role;
create function public.personal_reading_marks_available() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and coalesce((select enabled from private.personal_reading_mark_controls where singleton),false)
$$;
revoke all on function public.personal_reading_marks_available() from public,anon,authenticated,service_role;
grant execute on function public.personal_reading_marks_available() to authenticated;
create table public.personal_reading_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chapter_id bigint not null references public.chapters(id) on delete cascade,
  start_verse_id bigint not null references public.verses(id) on delete cascade,
  end_verse_id bigint not null references public.verses(id) on delete cascade,
  kind text not null check (kind in ('bookmark','highlight')),
  edition_slug text,
  layer text,
  source_digest text,
  start_offset integer,
  end_offset integer,
  color text,
  created_at timestamptz not null default now(),
  constraint personal_reading_mark_shape check (
    (kind='bookmark' and edition_slug is null and layer is null and source_digest is null and start_offset is null and end_offset is null and color is null)
    or
    (kind='highlight' and start_verse_id=end_verse_id and edition_slug is not null and length(edition_slug)<=120 and edition_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      and layer is not null and layer in ('original','translation') and source_digest is not null and source_digest ~ '^[0-9a-f]{64}$'
      and start_offset is not null and end_offset is not null and start_offset>=0 and end_offset>start_offset and end_offset<=100000 and end_offset-start_offset<=4000
      and color is not null and color in ('yellow','green','blue','pink'))
  ),
  constraint personal_reading_mark_identity unique nulls not distinct
    (user_id,chapter_id,start_verse_id,end_verse_id,kind,edition_slug,layer,source_digest,start_offset,end_offset)
);
-- Ordinary invoking trigger, scoped to canonical public source rows. No
-- privileges beyond those held by the signed-in caller.
create function private.check_personal_reading_mark_anchor() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare v_start record; v_end record;
begin
  select chapter_id,number,suffix into strict v_start from public.verses where id=new.start_verse_id;
  select chapter_id,number,suffix into strict v_end from public.verses where id=new.end_verse_id;
  if v_start.chapter_id<>new.chapter_id or v_end.chapter_id<>new.chapter_id
      or (v_start.number,v_start.suffix)>(v_end.number,v_end.suffix) then
    raise exception 'Invalid reading mark chapter or range' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.check_personal_reading_mark_anchor() from public,anon,authenticated;
create trigger personal_reading_mark_anchor before insert on public.personal_reading_marks
for each row execute function private.check_personal_reading_mark_anchor();

alter table public.personal_reading_marks enable row level security;
revoke all on public.personal_reading_marks from public,anon,authenticated,service_role;
grant select,delete on public.personal_reading_marks to authenticated;
-- No caller-supplied owner, ID, created time, or anchor reassignment.
grant insert(chapter_id,start_verse_id,end_verse_id,kind,edition_slug,layer,source_digest,start_offset,end_offset,color) on public.personal_reading_marks to authenticated;
grant update(color) on public.personal_reading_marks to authenticated;
create policy own_personal_reading_mark_select on public.personal_reading_marks
for select to authenticated using (user_id=(select auth.uid()) and (select public.personal_reading_marks_available()));
create policy own_personal_reading_mark_insert on public.personal_reading_marks
for insert to authenticated with check (user_id=(select auth.uid()) and (select public.personal_reading_marks_available()));
create policy own_personal_reading_mark_recolor on public.personal_reading_marks
for update to authenticated using(user_id=(select auth.uid()) and (select public.personal_reading_marks_available())) with check(user_id=(select auth.uid()) and (select public.personal_reading_marks_available()));
create policy own_personal_reading_mark_delete on public.personal_reading_marks
for delete to authenticated using(user_id=(select auth.uid()) and (select public.personal_reading_marks_available()));
-- Unique index begins with the same owner/chapter key, so chapter reads are
-- covered without a redundant index; list by created_at through this index.
create index personal_reading_mark_list on public.personal_reading_marks(user_id,created_at desc,id);

commit;
