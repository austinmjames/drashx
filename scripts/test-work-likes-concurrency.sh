#!/usr/bin/env bash
# #271: a like or a setting that races with unpublishing, hiding, a block or any of the three switches leaves nothing behind it should not.
# Needs real database sessions, so the disposable schema runner invokes it after the sequential fixture. It removes what it adds.
set -euo pipefail
DB="drashx_schema_test"
# Never inherit a remote host or service setting. This harness only runs on the local throwaway cluster.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -qAt -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
q() { "${PSQL[@]}"; }
[ "$(echo "select current_database() = 'drashx_schema_test' and inet_server_addr() is null" | q)" = t ] || { echo "Refusing a non-disposable database"; exit 1; }
AUTHOR=27100000-0000-4000-8000-0000000000a1; READER=27100000-0000-4000-8000-0000000000a2
SWITCHES="private.project_publication_controls private.work_publication_controls private.work_like_controls"
[ "$(echo "select not exists(select 1 from auth.users where id in('$AUTHOR','$READER')) and not private.work_likes_enabled()" | q)" = t ] || { echo "Unexpected fixture or control state"; exit 1; }
WERE=""; for s in $SWITCHES; do WERE="${WERE}update $s set enabled='$(echo "select enabled from $s" | q)';"; done
ADDED=$(echo "select coalesce(string_agg('alter table auth.users drop column '||c,';'),'')||';' from unnest(array['email','email_confirmed_at']) c where not exists(select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name=c)" | q)
clean() { echo "delete from public.projects where slug='like-race';delete from auth.users where id in('$AUTHOR','$READER');$WERE$ADDED" | q >/dev/null; }
trap clean EXIT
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
prefer() { echo "set role authenticated;select set_config('request.jwt.claim.sub','$READER',false) \\g /dev/null
select coalesce(public.set_my_work_like_preferences(true,true)::text,'refused');" | q; }
# The other change is made and held open for a moment while the reader acts, then committed.
during() { # name, change, what the reader does; its answer is left in ANSWER
  { echo "set application_name='drashx-like-race';begin;$2;select pg_sleep(1.2);commit;" | q >/dev/null; } & local held=$! ready=false
  for _ in $(seq 60); do
    if [ "$(echo "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-like-race' and wait_event='PgSleep'" | q)" = 1 ]; then ready=true; break; fi
    sleep 0.05
  done
  [ "$ready" = true ] || { wait "$held" || true; echo "$1: the other session never made its change"; exit 1; }
  local before; before=$(date +%s%N); ANSWER=$("${@:3}"); local waited=$((($(date +%s%N)-before)/1000000))
  wait "$held"; [ "$waited" -gt 300 ] || { echo "$1: the reader did not wait ($waited ms)"; exit 1; }
}
race() { # name, change, undo, expected
  clear; during "$1" "$2" like "$ONE"; expect "$1" "$4"; echo "$3;" | q >/dev/null
}
for s in $SWITCHES; do
  race "like while $s goes off" "update $s set enabled=false" "update $s set enabled=true" "0 0 0 0"
  during "setting while $s goes off" "update $s set enabled=false" prefer
  [ "$ANSWER $(echo "select count(*) from private.work_like_preferences where user_id='$READER'" | q)" = "refused 0" ] || { echo "A setting was saved after $s went off: $ANSWER"; exit 1; }
  echo "setting while $s goes off: refused PASS"; echo "update $s set enabled=true;" | q
done
[ "$(prefer)" != refused ] || { echo "A setting was refused with everything on"; exit 1; }
race "project unpublished" "update private.project_publications set published=false where title='Like race'" "update private.project_publications set published=true where title='Like race'" "0 0 0 0"
race "work withdrawn" "update private.work_publications set status='withdrawn',published_at=null where id='$ONE'" "update private.work_publications set status='published',published_at=now() where id='$ONE'" "0 0 0 0"
# A block says nothing to the reader: the like is kept for them and never counted.
race "blocked" "insert into private.user_blocks(blocker_id,blocked_id) values('$AUTHOR','$READER')" "delete from private.user_blocks where blocker_id='$AUTHOR'" "1 0 1 1"
clear; for _ in 1 2 3 4 5 6; do like "$ONE" >/dev/null & done; wait; expect "the same like six times at once" "1 1 1 1"
clear; for n in $(seq 1 40); do like "$(echo "select $(work "$n");" | q)" >/dev/null & [ $((n % 8)) -ne 0 ] || wait; done; wait; expect "40 likes, eight at a time" "30 30 1 30"
