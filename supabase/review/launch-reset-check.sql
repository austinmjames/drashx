-- Read-only. Prints one line per table: rows, and a checksum that does not depend on row order.
-- Run it before 20261225140000, on the test restore, and after 20261225150000, then compare (docs/qa/launch-reset.md).
-- Left out: the avatar and icon fields the two migrations reset, and the time stamp that changes with them.
\set QUIET on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' '
begin isolation level repeatable read;
create temp table launch_reset_check(tab text primary key, total bigint, checksum numeric) on commit drop;
do $$
declare t record; reset text[];
begin
 for t in select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.relkind='r' and n.nspname in ('public','private') order by 1,2 loop
  reset:=case t.nspname||'.'||t.relname
   when 'public.public_profile_drafts' then array['avatar_style','show_avatar_public','show_avatar_project','updated_at']
   when 'private.project_publications' then array['badge','updated_at']
   else array[]::text[] end;
  execute format('insert into launch_reset_check select %L, count(*), coalesce(sum(hashtextextended((to_jsonb(r)-%L::text[])::text,0)::numeric),0) from %I.%I r',
   t.nspname||'.'||t.relname, reset, t.nspname, t.relname);
 end loop;
end $$;
select tab, total, checksum from launch_reset_check order by tab;
-- Sign-in accounts are counted, not read.
select 'auth.users', count(*), 0 from auth.users;
rollback;
