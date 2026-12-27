#!/usr/bin/env bash
# #657: a status save must survive a follower deleting their account at the same moment, and an unfollow must win.
# Needs two real database sessions, so the disposable schema runner invokes it after the sequential fixture.
set -euo pipefail
DB="drashx_schema_test"
# Never inherit a remote host or service setting. This harness only runs on the local throwaway cluster.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -At -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
[ "$("${PSQL[@]}" -c "select current_database() = 'drashx_schema_test' and inet_server_addr() is null")" = t ] || { echo "Refusing a non-disposable database"; exit 1; }
ID="65700000-0000-4000-9000-00000000000"
AUTHOR="${ID}1"
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id::text like '${ID}%') and not (select enabled from private.followed_status_notification_control where singleton) and not (select enabled from private.user_follow_controls where singleton)")" = t ] || { echo "Unexpected fixture or control state"; exit 1; }
clean() { "${PSQL[@]}" -q -c "delete from public.public_profile_drafts where user_id='$AUTHOR'; delete from auth.users where id::text like '${ID}%'; update private.followed_status_notification_control set enabled=false where singleton; update private.user_follow_controls set enabled=false where singleton" >/dev/null; }
trap clean EXIT
"${PSQL[@]}" -q >/dev/null <<SQL
alter table auth.users add column if not exists email text, add column if not exists email_confirmed_at timestamptz;
update private.user_follow_controls set enabled=true where singleton;
update private.followed_status_notification_control set enabled=true where singleton;
insert into auth.users(id,email,email_confirmed_at) select ('$ID'||n)::uuid,'race-'||n||'@example.test',now() from generate_series(1,4) n;
insert into public.legal_acceptances(user_id,slug,version) select ('$ID'||n)::uuid,slug,version from public.legal_documents,generate_series(1,4) n where requires_acceptance on conflict do nothing;
select set_config('request.jwt.claim.sub','$AUTHOR',false);
insert into public.public_profile_drafts(user_id,handle,public_name,status,published,search_discoverable,show_status_public,publication_consent_at,publication_privacy_version)
 select '$AUTHOR',u.handle,'Race author','before',true,true,true,now(),(select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1)
 from private.usernames u where u.user_id='$AUTHOR'
 on conflict(user_id) do update set public_name=excluded.public_name,status=excluded.status,published=true,search_discoverable=true,show_status_public=true,
  publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version;
insert into private.user_follows(follower_id,followed_id) select ('$ID'||n)::uuid,'$AUTHOR' from generate_series(2,4) n;
SQL
# Holds the given change open in one session while the author saves in another.
race() {
  "${PSQL[@]}" -q -c "set application_name='drashx-followed-status-race'; begin; $1; select pg_sleep(3); commit;" >/dev/null & local other=$!
  local ready=false
  for _ in $(seq 50); do
    if [ "$("${PSQL[@]}" -c "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-followed-status-race' and wait_event='PgSleep'")" = 1 ]; then ready=true; break; fi
    sleep 0.05
  done
  if [ "$ready" != true ]; then wait "$other" || true; echo "Race session never acquired its lock"; exit 1; fi
  "${PSQL[@]}" -q -c "begin; select set_config('request.jwt.claim.sub','$AUTHOR',true); set local role authenticated; update public.public_profile_drafts set status='$2' where user_id='$AUTHOR'; commit;" >/dev/null
  wait "$other"
}
expect() {
  local got; got="$("${PSQL[@]}" -q -c "$1" | tail -n 1)"
  [ "$got" = "$2" ] || { echo "FAIL $3: expected $2, got $got"; exit 1; }
  echo "$3 PASS"
}
sees() { echo "select set_config('request.jwt.claim.sub','$ID$1',false); set role authenticated; select exists(select 1 from private.my_followed_status_rows())"; }

race "delete from auth.users where id='${ID}2'" "first status"
expect "select status from public.public_profile_drafts where user_id='$AUTHOR'" "first status" "First status saved while a follower's account is being deleted"
expect "select count(*) from private.followed_status_audience where follower_id='${ID}2'" 0 "Deleted follower left out"
race "delete from private.user_follows where follower_id='${ID}3' and followed_id='$AUTHOR'" "second status"
expect "$(sees 3)" f "Unfollow during a save hides the status"
expect "$(sees 4)" t "Remaining follower sees the status"

clean
trap - EXIT
expect "select count(*) from auth.users where id::text like '${ID}%'" 0 "Disposable race fixtures removed"
expect "select not (select enabled from private.followed_status_notification_control where singleton) and not (select enabled from private.user_follow_controls where singleton)" t "Disposable controls restored"
