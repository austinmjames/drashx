#!/usr/bin/env bash
# GH #154: translation suggestions, lock-order regression against the disposable native PostgreSQL test database.
set -euo pipefail
DB=drashx_schema_test
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -At -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
q(){ "${PSQL[@]}" -q -c "$1" | tail -n 1; }
[ "$(q "select current_database()='drashx_schema_test' and inet_server_addr() is null")" = t ] || { echo "Refusing non-disposable database"; exit 1; }
OWNER=15420000-0000-4000-9000-000000000001
MEMBER=15420000-0000-4000-9000-000000000002
SLUG=translation-suggestion-concurrency-fixture
[ "$(q "select not exists(select 1 from auth.users where id in ('$OWNER','$MEMBER')) and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.project_tool_controls where singleton)")" = t ] || { echo "Unexpected fixture or switch state"; exit 1; }
clean(){ "${PSQL[@]}" -q -c "begin; delete from public.projects where slug='$SLUG' and owner_id='$OWNER'; delete from auth.users where id in ('$OWNER','$MEMBER'); update private.project_tool_controls set enabled=false where singleton; commit" >/dev/null; }
trap clean EXIT
"${PSQL[@]}" -q >/dev/null <<SQL
update private.project_tool_controls set enabled=true where singleton;
insert into auth.users(id,email,email_confirmed_at) values('$OWNER','translation-suggestion-race-owner@example.invalid',now()),('$MEMBER','translation-suggestion-race-member@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id in ('$OWNER','$MEMBER');
insert into public.projects(slug,title,owner_id) values('$SLUG','Suggestion race fixture','$OWNER');
insert into public.project_members(project_id,user_id,role,access_level) select id,'$MEMBER','viewer','reply_only' from public.projects where slug='$SLUG';
SQL
P=$(q "select id from public.projects where slug='$SLUG'")
V=$(q "select v.id from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where w.slug='tanakh' order by v.id limit 1")
as_user(){ echo "select set_config('request.jwt.claim.sub','$1',true); set local role authenticated;"; }
suggest(){ q "begin; $(as_user "$MEMBER") select public.suggest_translation_edit($P,$V,jsonb_build_object('edition','standard','body',$2,'notes','[]'::jsonb),null,'$1','[]'); commit;"; }
settle(){ echo "select public.settle_translation_suggestion($P,$1,'$2')"; }
refused(){ "${PSQL[@]}" -q -c "begin; $(as_user "$1") do \$\$ begin perform ${2#select };raise exception 'a settled suggestion was settled again';exception when object_not_in_prerequisite_state then null;end \$\$; commit" >/dev/null; echo "$3 PASS"; }
# q includes no COMMIT tag (-q). Each query's last value is the function result.
race_start(){
  "${PSQL[@]}" -q -c "set application_name='drashx-translation-suggestion-race'; begin; $(as_user "$1") $2; select pg_sleep(3); commit;" >/dev/null & other=$!
  for _ in $(seq 80); do
    if [ "$(q "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-translation-suggestion-race' and wait_event='PgSleep'")" = 1 ]; then return; fi
    sleep 0.05
  done
  wait "$other" || true; echo "Race did not acquire its lock"; exit 1
}
expect(){ [ "$(q "$1")" = "$2" ] || { echo "FAIL $3"; exit 1; }; echo "$3 PASS"; }
N=$(suggest 'Accepted from concurrent tab' null)
race_start "$OWNER" "$(settle "$N" accept)"
refused "$MEMBER" "$(settle "$N" withdraw)" "Concurrent acceptance wins over stale withdrawal"
wait "$other"
text_now="select body from public.project_verse_translations where project_id=$P and verse_id=$V and is_edited"
expect "$text_now" 'Accepted from concurrent tab' "Accepted wording kept"
N2=$(suggest 'Withdrawn from concurrent tab' "'Accepted from concurrent tab'")
race_start "$MEMBER" "$(settle "$N2" withdraw)"
refused "$OWNER" "$(settle "$N2" accept)" "Concurrent withdrawal wins over stale acceptance"
wait "$other"
expect "$text_now" 'Accepted from concurrent tab' "Withdrawn wording never applied"
clean
trap - EXIT
expect "select not exists(select 1 from auth.users where id in ('$OWNER','$MEMBER')) and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.project_tool_controls where singleton)" t "Disposable suggestion race fixtures removed"
