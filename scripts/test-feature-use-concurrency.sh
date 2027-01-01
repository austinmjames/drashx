#!/usr/bin/env bash
# #812: a visit that races with switching counting off, or with a new key, is not counted.
# Needs real database sessions, so the disposable schema runner invokes it after the sequential fixture. It removes what it adds.
set -euo pipefail
DB="drashx_schema_test"
# Never inherit a remote host or service setting. This harness only runs on the local throwaway cluster.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -qAt -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
q() { "${PSQL[@]}"; }
[ "$(echo "select current_database() = 'drashx_schema_test' and inet_server_addr() is null" | q)" = t ] || { echo "Refusing a non-disposable database"; exit 1; }
KEY=$(printf 'r%.0s' $(seq 40))
[ "$(echo "select not enabled and key_sha256 is null and not exists(select 1 from private.feature_use_daily) from private.feature_use_controls" | q)" = t ] || { echo "Unexpected fixture or control state"; exit 1; }
clean() { echo "delete from private.feature_use_daily;update private.feature_use_controls set enabled=false,key_sha256=null" | q; }
trap clean EXIT
on() { echo "update private.feature_use_controls set enabled=true,key_sha256=sha256(convert_to('$KEY','UTF8'))" | q; }
count() { echo "set role anon;select public.count_feature_use('maps','$KEY');" | q; }
total() { echo "select coalesce(sum(uses),0) from private.feature_use_daily" | q; }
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
on; for _ in 1 2 3 4 5 6 7 8; do count >/dev/null & done; wait
[ "$(total)" = 8 ] || { echo "Eight visits at once were counted as $(total)"; exit 1; }; echo "eight visits at once PASS"
for change in "enabled=false" "key_sha256=sha256('another key')"; do
  during "update private.feature_use_controls set $change" count
  [ "$(total)" = 8 ] || { echo "A visit was counted after: $change"; exit 1; }; echo "no count after $change PASS"; on
done
