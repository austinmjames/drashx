#!/usr/bin/env bash
# #724: two people adding the same research event at the same moment must end with one timeline and one copy.
# Needs two real database sessions, so the disposable schema runner invokes it after the sequential fixture.
set -euo pipefail
DB="drashx_schema_test"
# Never inherit a remote host or service setting. This harness only runs on the local throwaway cluster.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -At -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
[ "$("${PSQL[@]}" -c "select current_database() = 'drashx_schema_test' and inet_server_addr() is null")" = t ] || { echo "Refusing a non-disposable database"; exit 1; }
WHO="72400000-0000-4000-9000-000000000001" SLUG="timeline-race-fixture"
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$WHO') and not (select enabled from private.project_timeline_controls where singleton)")" = t ] || { echo "Unexpected fixture or control state"; exit 1; }
clean() { "${PSQL[@]}" -q -c "delete from public.projects where slug='$SLUG'; delete from auth.users where id='$WHO'; update private.project_timeline_controls set enabled=false where singleton" >/dev/null; }
trap clean EXIT
"${PSQL[@]}" -q >/dev/null <<SQL
update private.project_timeline_controls set enabled=true where singleton;
insert into auth.users(id) values('$WHO');
insert into public.legal_acceptances(user_id,slug,version) select '$WHO',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
insert into public.projects(slug,title,owner_id) values('$SLUG','Timeline race','$WHO');
SQL
P="$("${PSQL[@]}" -c "select id from public.projects where slug='$SLUG'")"
as="select set_config('request.jwt.claim.sub','$WHO',true); set local role authenticated"
event() { echo "jsonb_build_object('id',gen_random_uuid(),'title','Race','group','','opinion','','startYear',624,'endYear',624,'hebrewYear',null,'approximate',false,'note','','catalogId','$1')"; }
# Both sessions add; the first keeps its transaction open so the second really has to wait.
race() {
  "${PSQL[@]}" -q -c "set application_name='drashx-timeline-race'; begin; $as; select public.add_project_timeline_event($P,$1); select pg_sleep(1.5); commit;" >/dev/null & local other=$!
  local ready=false
  for _ in $(seq 50); do
    if [ "$("${PSQL[@]}" -c "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-timeline-race' and wait_event='PgSleep'")" = 1 ]; then ready=true; break; fi
    sleep 0.05
  done
  if [ "$ready" != true ]; then wait "$other" || true; echo "Race session never acquired its lock"; exit 1; fi
  answer="$("${PSQL[@]}" -q -c "begin; $as; select public.add_project_timeline_event($P,$2); commit;" | tail -n 1)"
  wait "$other"
}
expect() { [ "$1" = "$2" ] || { echo "FAIL $3: expected $2, got $1"; exit 1; }; echo "$3 PASS"; }
state() { "${PSQL[@]}" -c "select count(*)||' '||coalesce(sum(jsonb_array_length(events)),0) from private.project_timelines where project_id=$P"; }

race "null,'Early years',$(event event:badr)" "null,'Early years',$(event event:badr)"
expect "$answer $(state)" "present 1 1" "Two new timelines at once are one timeline with one copy"
ID="'$("${PSQL[@]}" -c "select id from private.project_timelines where project_id=$P")'"
race "$ID,null,$(event event:uhud)" "$ID,null,$(event event:uhud)"
expect "$answer $(state)" "present 1 2" "The same event added twice at once is one copy"
race "$ID,null,$(event event:hijra)" "$ID,null,$(event event:death-of-khadija)"
expect "$answer $(state)" "added 1 4" "Two different events at once are both kept"

clean
trap - EXIT
expect "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$WHO') and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.project_timeline_controls where singleton)")" t "Disposable race fixtures removed"
