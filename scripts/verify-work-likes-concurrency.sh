#!/usr/bin/env bash
# #271: a like that races with unpublishing, hiding, switching off or a block leaves nothing behind it should not.
# Real sessions, so it needs the throwaway database scripts/test-schema.sh leaves: run that first, then this. It commits test rows there.
set -euo pipefail
DB="${DRASHX_SCHEMA_TEST_DB:-drashx_schema_test}"
q() { if [ "$(id -u)" = 0 ]; then su postgres -c "psql -v ON_ERROR_STOP=1 -qAtX -d $DB"; else psql -v ON_ERROR_STOP=1 -qAtX -d "$DB"; fi; }
AUTHOR=27100000-0000-4000-8000-0000000000a1; READER=27100000-0000-4000-8000-0000000000a2
q >/dev/null <<SQL
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values('$AUTHOR','race1@example.test',now()),('$READER','race2@example.test',now());
insert into public.legal_acceptances(user_id,slug,version) select u::uuid,slug,version from public.legal_documents,unnest(array['$AUTHOR','$READER']) u where requires_acceptance on conflict do nothing;
update private.project_publication_controls set enabled=true;update private.work_publication_controls set enabled=true;update private.work_like_controls set enabled=true;
select set_config('request.jwt.claim.sub','$AUTHOR',false);
insert into public.projects(slug,title,owner_id) values('like-race','Like race','$AUTHOR');
insert into private.project_publications(project_id,published,consented_by,consented_at,title) select id,true,'$AUTHOR',now(),'Like race' from public.projects where slug='like-race';
do \$\$ declare p bigint;v bigint;begin select id into p from public.projects where slug='like-race';select min(id) into v from public.verses;
 for n in 1..40 loop with c as(insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values(p,v,'$AUTHOR',n,'note','Race '||n,'Body') returning id)
  insert into private.work_publications(commentary_id,project_id,author_id,requested_owner,approved_owner,status,source_hash,title,body,reference,byline,published_at)
  select id,p,'$AUTHOR','$AUTHOR','$AUTHOR','published',repeat('a',64),'Race '||n,'Body','Genesis 1:1','Author',now() from c;end loop;end \$\$;
SQL
work() { echo "(select id from private.work_publications where title='Race $1' and author_id='$AUTHOR')"; }
like() { echo "set role authenticated;select set_config('request.jwt.claim.sub','$READER',false) \\g /dev/null
select public.set_work_like('$1',true);" | q; }
ONE=$(echo "select $(work 1);" | q)
state() { echo "select (select count(*) from private.work_likes where user_id='$READER')||' '||(select count(*) from private.work_likes where user_id='$READER' and counted)||' '||(select count(*) from private.work_like_days where user_id='$READER')||' '||coalesce((select used from private.work_like_days where user_id='$READER'),0);" | q; }
clear() { echo "delete from private.work_likes where user_id='$READER';delete from private.work_like_days where user_id='$READER';" | q; }
expect() { local got; got=$(state); [ "$got" = "$2" ] || { echo "$1: likes, counted, day rows, used = $got, expected $2"; exit 1; }; echo "$1: $got PASS"; }
# The other change is made and held open for a moment while the reader likes, then committed.
race() { # name, change, undo, expected
  clear
  { echo "begin;$2;select pg_sleep(1.2);commit;" | q >/dev/null; } & local held=$!
  sleep 0.5; local before; before=$(date +%s%N); like "$ONE" >/dev/null; local waited=$((($(date +%s%N)-before)/1000000))
  wait "$held"; [ "$waited" -gt 300 ] || { echo "$1: the like did not wait ($waited ms)"; exit 1; }
  expect "$1" "$4"; echo "$3;" | q >/dev/null
}
race "switched off" "update private.work_like_controls set enabled=false" "update private.work_like_controls set enabled=true" "0 0 0 0"
race "project unpublished" "update private.project_publications set published=false where title='Like race'" "update private.project_publications set published=true where title='Like race'" "0 0 0 0"
race "work withdrawn" "update private.work_publications set status='withdrawn',published_at=null where id='$ONE'" "update private.work_publications set status='published',published_at=now() where id='$ONE'" "0 0 0 0"
# A block says nothing to the reader: the like is kept for them and never counted.
race "blocked" "insert into private.user_blocks(blocker_id,blocked_id) values('$AUTHOR','$READER')" "delete from private.user_blocks where blocker_id='$AUTHOR'" "1 0 1 1"
clear; for _ in 1 2 3 4 5 6; do like "$ONE" >/dev/null & done; wait; expect "the same like six times at once" "1 1 1 1"
clear; for n in $(seq 1 40); do like "$(echo "select $(work "$n");" | q)" >/dev/null & [ $((n % 8)) -ne 0 ] || wait; done; wait; expect "40 likes, eight at a time" "30 30 1 30"
