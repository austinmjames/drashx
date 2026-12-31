#!/usr/bin/env bash
# AUS-272 actual PostgreSQL two-session race. Disposable local DB only.
set -euo pipefail
DB=drashx_schema_test
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -qAt -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
[ "$("${PSQL[@]}" -c "select current_database()='drashx_schema_test' and inet_server_addr() is null")" = t ] || { echo "Refusing non-disposable database";exit 1; }
WHO=27200000-0000-4000-8000-000000000901
SLUG=offline-receipt-race-fixture
OP=27200000-0000-4000-8000-000000000902
DRAFT=27200000-0000-4000-8000-000000000903
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$WHO') and not exists(select 1 from public.projects where slug='$SLUG') and not(select enabled from private.offline_edit_controls where singleton) and not(select enabled from private.project_tool_controls where singleton)")" = t ] || { echo "Unexpected fixture/control state";exit 1; }
clean(){
 "${PSQL[@]}" -c "delete from public.projects where slug='$SLUG';delete from auth.users where id='$WHO';update private.offline_edit_controls set enabled=false where singleton;update private.project_tool_controls set enabled=false where singleton" >/dev/null
}
trap clean EXIT
"${PSQL[@]}" >/dev/null <<SQL
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}'::jsonb;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values('$WHO','offline-race@example.invalid',now(),jsonb_build_object('drashx_author_pro_until',to_char((now()+interval '30 days') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')));
insert into public.legal_acceptances(user_id,slug,version) select '$WHO',slug,version from(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into public.projects(slug,title,owner_id) values('$SLUG','Offline race only','$WHO');
update private.offline_edit_controls set enabled=true where singleton;
update private.project_tool_controls set enabled=true where singleton;
SQL
P=$("${PSQL[@]}" -c "select id from public.projects where slug='$SLUG'")
V=$("${PSQL[@]}" -c "select id from public.verses where osis_id='Gen.1.1'")
[ -n "$P" ] && [ -n "$V" ] || { echo "Missing synthetic target";exit 1; }
as="select set_config('request.jwt.claim.sub','$WHO',true);set local role authenticated"
BASE=$("${PSQL[@]}" -c "begin;$as;select public.offline_edit_snapshot($P,'commentary',$V,null,null,'$DRAFT')->>'baseRevision';commit" | tail -n1)
[ "${BASE:0:7}" = sha256: ] || { echo "Missing baseline";exit 1; }
payload="jsonb_build_object('body','Race created {{fn:1}}','title','Race','style','note','end',null,'notes','[{\"sort_order\":1,\"body\":\"Original footnote\"}]'::jsonb)::text"
send="public.apply_offline_edit($P,'$OP','commentary',$V,null,null,'$DRAFT','$BASE',$payload)"
wait_for_lock(){
 local ready=false
 for _ in $(seq 100); do
  if [ "$("${PSQL[@]}" -c "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-offline-race' and wait_event='PgSleep'")" = 1 ];then ready=true;break;fi
  sleep 0.05
 done
 [ "$ready" = true ] || { echo "Race session did not reach wait";exit 1; }
}
"${PSQL[@]}" -c "set application_name='drashx-offline-race';begin;$as;select $send;select pg_sleep(1.5);commit" >/dev/null &
PID=$!
wait_for_lock
answer=$("${PSQL[@]}" -c "begin;$as;select $send->>'status';commit" | tail -n1)
wait "$PID"
[ "$answer" = applied ] && [ "$("${PSQL[@]}" -c "select count(*) from private.offline_edit_receipts where project_id=$P")" = 1 ] &&
 [ "$("${PSQL[@]}" -c "select count(*) from public.commentaries where project_id=$P")" = 1 ] || { echo "Duplicate operation race failed";exit 1; }
echo "Concurrent identical offline create: one commentary and receipt PASS"
E=$("${PSQL[@]}" -c "select id from public.commentaries where project_id=$P")
BASE=$("${PSQL[@]}" -c "begin;$as;select public.offline_edit_snapshot($P,'commentary',$V,$E,null,null)->>'baseRevision';commit" | tail -n1)
# Hold actual direct footnote edit open. Update waits for child row, then must compare
# the committed footnote, not the older parent body or pre-lock snapshot.
"${PSQL[@]}" -c "set application_name='drashx-offline-race';begin;$as;update public.commentary_footnotes set body='Concurrent footnote' where commentary_id=$E;select pg_sleep(1.5);commit" >/dev/null &
PID=$!
wait_for_lock
op2=27200000-0000-4000-8000-000000000904
answer=$("${PSQL[@]}" -c "begin;$as;select public.apply_offline_edit($P,'$op2','commentary',$V,$E,null,null,'$BASE',jsonb_build_object('body','Stale offline wording','title','Race','style','note','end',null,'notes','[]'::jsonb)::text)->>'status';commit" | tail -n1)
wait "$PID"
[ "$answer" = conflict ] && [ "$("${PSQL[@]}" -c "select body from public.commentary_footnotes where commentary_id=$E")" = "Concurrent footnote" ] &&
 [ "$("${PSQL[@]}" -c "select count(*) from private.offline_edit_receipts where project_id=$P")" = 1 ] || { echo "Concurrent child footnote stale write failed";exit 1; }
echo "Concurrent footnote-only edit: stale offline save refused and actual text kept PASS"
BASE=$("${PSQL[@]}" -c "begin;$as;select public.offline_edit_snapshot($P,'commentary',$V,$E,null,null)->>'baseRevision';commit" | tail -n1)
op3=27200000-0000-4000-8000-000000000905
op4=27200000-0000-4000-8000-000000000906
"${PSQL[@]}" -c "set application_name='drashx-offline-race';begin;$as;select public.apply_offline_edit($P,'$op3','commentary',$V,$E,null,null,'$BASE',jsonb_build_object('body','Concurrent winner','title','Race','style','note','end',null,'notes','[]'::jsonb)::text);select pg_sleep(1.5);commit" >/dev/null &
PID=$!
wait_for_lock
answer=$("${PSQL[@]}" -c "begin;$as;select public.apply_offline_edit($P,'$op4','commentary',$V,$E,null,null,'$BASE',jsonb_build_object('body','Concurrent stale','title','Race','style','note','end',null,'notes','[]'::jsonb)::text)->>'status';commit" | tail -n1)
wait "$PID"
[ "$answer" = conflict ] && [ "$("${PSQL[@]}" -c "select body from public.commentaries where id=$E")" = "Concurrent winner" ] &&
 [ "$("${PSQL[@]}" -c "select count(*) from private.offline_edit_receipts where project_id=$P")" = 2 ] || { echo "Concurrent stale body failed";exit 1; }
echo "Concurrent existing commentary writes: first commit kept, stale second refused PASS"
clean;trap - EXIT
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$WHO') and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.offline_edit_controls where singleton) and not (select enabled from private.project_tool_controls where singleton)")" = t ]
echo "Offline concurrent fixture exact cleanup PASS"
