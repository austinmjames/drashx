#!/usr/bin/env bash
# #806: a PDF that races with the limit being switched off is not counted, and two books at once cannot both take the last export.
# Needs real database sessions, so the disposable schema runner invokes it after the sequential fixture. It removes what it adds.
set -euo pipefail
DB="drashx_schema_test"
# Never inherit a remote host or service setting. This harness only runs on the local throwaway cluster.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -qAt -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
q() { "${PSQL[@]}"; }
[ "$(echo "select current_database() = 'drashx_schema_test' and inet_server_addr() is null" | q)" = t ] || { echo "Refusing a non-disposable database"; exit 1; }
WHO=80600000-0000-4000-8000-0000000000a1
[ "$(echo "select not enabled and not exists(select 1 from auth.users where id='$WHO') from private.pdf_export_controls" | q)" = t ] || { echo "Unexpected fixture or control state"; exit 1; }
clean() { echo "delete from public.projects where slug='pdf-race';delete from auth.users where id='$WHO';update private.pdf_export_controls set enabled=false" | q; }
trap clean EXIT
q >/dev/null <<SQL
insert into auth.users(id) values('$WHO');
insert into public.legal_acceptances(user_id,slug,version) select '$WHO',slug,version from public.legal_documents where requires_acceptance on conflict do nothing;
select set_config('request.jwt.claim.sub','$WHO',false);
insert into public.projects(slug,title,owner_id) values('pdf-race','PDF race','$WHO');
update private.pdf_export_controls set enabled=true;
SQL
P=$(echo "select id from public.projects where slug='pdf-race'" | q)
claim() { echo "set role authenticated;select set_config('request.jwt.claim.sub','$WHO',false) \\g /dev/null
select public.claim_pdf_export($P,repeat('$1',64),'$2'${3:+,'$3'});" | q; }
rows() { echo "select (select count(*) from private.pdf_exports where user_id='$WHO')||' '||(select count(*) from private.pdf_export_attempts where user_id='$WHO')" | q; }
# The switch is changed and held open for a moment while the other request arrives, then committed.
during() { # change, request; its answer is left in ANSWER
  { echo "set application_name='drashx-switch-race';begin;$1;select pg_sleep(1.2);commit;" | q >/dev/null; } & local held=$! ready=false
  for _ in $(seq 60); do
    if [ "$(echo "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-switch-race' and wait_event='PgSleep'" | q)" = 1 ]; then ready=true; break; fi
    sleep 0.05
  done
  [ "$ready" = true ] || { wait "$held" || true; echo "The other session never made its change"; exit 1; }
  local before; before=$(date +%s%N); ANSWER=$("$2"); local waited=$((($(date +%s%N)-before)/1000000))
  wait "$held"; [ "$waited" -gt 300 ] || { echo "The request did not wait ($waited ms)"; exit 1; }
}
start() { claim a start; }
during "update private.pdf_export_controls set enabled=false" start
[ "$(rows)" = "0 0" ] || { echo "A build was stored after the limit went off: $(rows)"; exit 1; }; echo "start while the limit goes off: nothing stored PASS"
echo "update private.pdf_export_controls set enabled=true" | q
ID=$(start | sed -n 's/.*"attempt": "\([0-9a-f-]*\)".*/\1/p'); [ -n "$ID" ] || { echo "No attempt was given"; exit 1; }
finish() { claim a finish "$ID"; }
during "update private.pdf_export_controls set enabled=false" finish
[ "$(rows)" = "0 0" ] || { echo "A PDF was counted after the limit went off: $(rows)"; exit 1; }; echo "finish while the limit goes off: nothing counted, place given back PASS"
echo "update private.pdf_export_controls set enabled=true" | q
for book in a b c d e f; do claim "$book" start >/dev/null & done; wait
[ "$(rows)" = "0 2" ] || { echo "Six books at once took $(rows), expected two places"; exit 1; }; echo "six books at once take two places PASS"
