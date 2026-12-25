-- Read-only. Prints one line per table: rows, and a checksum that does not depend on row order.
-- Run it before 20261225140000, on the test restore, and after 20261225150000, then compare (docs/qa/launch-reset.md).
-- Left out: the two columns the migrations add. Everything that was there before is counted, old avatars and icons too.
\set QUIET on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' '
begin isolation level repeatable read;
create temp table launch_reset_check(tab text primary key, total bigint, checksum numeric) on commit drop;
do $$
declare t record; added text[];
begin
 for t in select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.relkind='r' and n.nspname in ('public','private') order by 1,2 loop
  added:=case t.nspname||'.'||t.relname
   when 'public.public_profile_drafts' then array['avatar_look']
   when 'private.project_publications' then array['icon']
   else array[]::text[] end;
  execute format('insert into launch_reset_check select %L, count(*), coalesce(sum(hashtextextended((to_jsonb(r)-%L::text[])::text,0)::numeric),0) from %I.%I r',
   t.nspname||'.'||t.relname, added, t.nspname, t.relname);
 end loop;
end $$;
select tab, total, checksum from launch_reset_check order by tab;
-- Sign-in accounts are counted, not read.
select 'auth.users', count(*), 0 from auth.users;
rollback;
