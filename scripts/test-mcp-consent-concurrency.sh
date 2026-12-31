#!/usr/bin/env bash
# AUS-276: actual overlapping sessions must produce at most one code.
# Strictly local disposable PostgreSQL schema test; never an external database.
set -euo pipefail
DB=drashx_schema_test
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -At -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}");fi
[ "$("${PSQL[@]}" -c "select current_database()='$DB' and inet_server_addr() is null")" = t ] || { echo "Refusing non-disposable DB";exit 1;}
ACTOR='27600000-0000-4000-9000-000000001001'
SESSION='27600000-0000-4000-9000-000000001002'
CLIENT='27600000-0000-4000-9000-000000001003'
H1="sha256:$(printf '%064x' 2761001)"
H2="sha256:$(printf '%064x' 2761002)"
C1="sha256:$(printf '%064x' 2761003)"
C2="sha256:$(printf '%064x' 2761004)"
C3="sha256:$(printf '%064x' 2761005)"
CHALLENGE='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaA'
RESOURCE='https://www.drashx.com/api/mcp'
CALLBACK='https://race.example.invalid/callback'
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$ACTOR') and not exists(select 1 from private.mcp_clients where id='$CLIENT') and not(select enabled or drafts_enabled or cimd_enabled from private.mcp_controls where singleton)")" = t ] || { echo "Unexpected fixture/control state";exit 1;}
tmp="$(mktemp -d)"
other=""
clean(){
 if [ -n "$other" ];then wait "$other" || true;fi
 "${PSQL[@]}" -q -c "delete from auth.users where id='$ACTOR';delete from private.mcp_clients where id='$CLIENT';update private.mcp_controls set enabled=false,drafts_enabled=false,cimd_enabled=false where singleton" >/dev/null
 rm -rf "$tmp"
}
trap clean EXIT
"${PSQL[@]}" -q >/dev/null <<SQL
alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists is_anonymous boolean default false;
update private.mcp_controls set enabled=true,drafts_enabled=false;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('$ACTOR','mcp-race@example.invalid',now(),false);
insert into auth.sessions(id,user_id) values('$SESSION','$ACTOR');
insert into public.legal_acceptances(user_id,slug,version) select '$ACTOR',d.slug,d.version from
(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d;
insert into private.mcp_clients(id,display_label,redirect_uris,can_read,can_commentary,can_translation,enabled) values('$CLIENT','Local Race Client',array['$CALLBACK'],true,true,false,true);
set role drashx_mcp_executor;
select public.mcp_register_consent_intent('$H1','$ACTOR','$SESSION','$CLIENT','Local Race Client','$CALLBACK','$RESOURCE',null,true,false,false,'$CHALLENGE',now()+interval '5 minutes');
select public.mcp_register_consent_intent('$H2','$ACTOR','$SESSION','$CLIENT','Local Race Client','$CALLBACK','$RESOURCE',null,true,false,false,'$CHALLENGE',now()+interval '5 minutes');
SQL
[ "$("${PSQL[@]}" -c "select count(*)=2 from private.mcp_consent_intents where actor_id='$ACTOR' and consumed_at is null")" = t ] || { echo "Receipt setup failed";exit 1;}
actor_sql="select set_config('request.jwt.claim.sub','$ACTOR',true);select set_config('request.jwt.claims',jsonb_build_object('session_id','$SESSION','is_anonymous',false)::text,true);set local role authenticated;"
race(){
 local first="$1" second="$2" label="$3"
 "${PSQL[@]}" -q -c "set application_name='drashx-mcp-consent-race';begin;$actor_sql $first;select pg_sleep(3);commit;" >"$tmp/first" 2>"$tmp/first.err" & other=$!
 local ready=false
 for _ in $(seq 60);do
  if [ "$("${PSQL[@]}" -c "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-mcp-consent-race' and wait_event='PgSleep'")" = 1 ];then ready=true;break;fi
  sleep 0.05
 done
 if [ "$ready" != true ];then wait "$other" || true;cat "$tmp/first.err";echo "Race session did not acquire receipt";exit 1;fi
 if "${PSQL[@]}" -q -c "begin;$actor_sql $second;commit;" >"$tmp/second" 2>"$tmp/second.err";then echo "Unexpected success: $label";exit 1;fi
 grep -q 'Connector consent unavailable' "$tmp/second.err"
 wait "$other"; other=""
 echo "$label PASS"
}
race "select public.mcp_complete_consent_intent('$H1','$C1',true)" "select public.mcp_complete_consent_intent('$H1','$C2',true)" "Overlapping approval allows exactly one code"
race "select public.mcp_deny_consent_intent('$H2')" "select public.mcp_complete_consent_intent('$H2','$C3',true)" "Overlapping denial wins against stale approval"
[ "$("${PSQL[@]}" -c "select (select count(*) from private.mcp_grants where actor_id='$ACTOR')=1 and (select count(*) from private.mcp_oauth_codes where grant_id in(select id from private.mcp_grants where actor_id='$ACTOR'))=1 and (select count(*) from private.mcp_consent_intents where actor_id='$ACTOR' and consumed_at is not null)=2")" = t ] || { echo "Unexpected race grant / receipt count";exit 1;}
clean;trap - EXIT
[ "$("${PSQL[@]}" -c "select not exists(select 1 from auth.users where id='$ACTOR') and not exists(select 1 from private.mcp_clients where id='$CLIENT') and not exists(select 1 from private.mcp_consent_intents where actor_id='$ACTOR') and not(select enabled or drafts_enabled or cimd_enabled from private.mcp_controls where singleton)")" = t ] || { echo "Fixture/control cleanup failed";exit 1;}
echo "MCP consent concurrency cleanup PASS"
