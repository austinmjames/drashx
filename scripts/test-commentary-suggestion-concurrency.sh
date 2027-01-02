#!/usr/bin/env bash
# GH #154: lock-order and access regression against the disposable native PostgreSQL test database.
set -euo pipefail
DB=drashx_schema_test
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS
PSQL=(psql -X -w -h /var/run/postgresql -p 5432 -v ON_ERROR_STOP=1 -At -d "$DB")
if ! psql -X -w -h /var/run/postgresql -p 5432 -d postgres -c "select 1" >/dev/null 2>&1; then PSQL=(sudo -u postgres "${PSQL[@]}"); fi
q(){ "${PSQL[@]}" -q -c "$1" | tail -n 1; }
[ "$(q "select current_database()='drashx_schema_test' and inet_server_addr() is null")" = t ] || { echo "Refusing non-disposable database"; exit 1; }
OWNER=15400000-0000-4000-9000-000000000001
MEMBER=15400000-0000-4000-9000-000000000002
SLUG=suggestion-concurrency-fixture
[ "$(q "select not exists(select 1 from auth.users where id in ('$OWNER','$MEMBER')) and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.project_tool_controls where singleton)")" = t ] || { echo "Unexpected fixture or switch state"; exit 1; }
clean(){ "${PSQL[@]}" -q -c "begin; delete from public.projects where slug='$SLUG' and owner_id='$OWNER'; delete from auth.users where id in ('$OWNER','$MEMBER'); update private.project_tool_controls set enabled=false where singleton; commit" >/dev/null; }
trap clean EXIT
"${PSQL[@]}" -q >/dev/null <<SQL
update private.project_tool_controls set enabled=true where singleton;
insert into auth.users(id,email,email_confirmed_at) values('$OWNER','suggestion-race-owner@example.invalid',now()),('$MEMBER','suggestion-race-member@example.invalid',now());
insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d where u.id in ('$OWNER','$MEMBER');
insert into public.projects(slug,title,owner_id) values('$SLUG','Suggestion race fixture','$OWNER');
insert into public.project_members(project_id,user_id,role,access_level) select id,'$MEMBER','viewer','reply_only' from public.projects where slug='$SLUG';
insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body,body_doc)
select p.id,(select min(id) from public.verses),'$OWNER',0,'note','Race','Original',
 '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Original"}]}]}' from public.projects p where slug='$SLUG';
SQL
P=$(q "select id from public.projects where slug='$SLUG'")
C=$(q "select id from public.commentaries where project_id=$P")
as_user(){ echo "select set_config('request.jwt.claim.sub','$1',true); set local role authenticated;"; }
suggest(){ q "begin; $(as_user "$MEMBER") select public.suggest_commentary_edit($P,$C,public.read_commentary_for_suggestion($P,$C)->>'seen',null,'note','Race','$1',jsonb_build_object('type','doc','content',jsonb_build_array(jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text','$1'))))),null,'[]'); commit;"; }
# q includes no COMMIT tag (-q). Each query's last value is the function result.
race_start(){
  "${PSQL[@]}" -q -c "set application_name='drashx-suggestion-race'; begin; $(as_user "$1") $2; select pg_sleep(3); commit;" >/dev/null & other=$!
  for _ in $(seq 80); do
    if [ "$(q "select count(*) from pg_stat_activity where datname='$DB' and application_name='drashx-suggestion-race' and wait_event='PgSleep'")" = 1 ]; then return; fi
    sleep 0.05
  done
  wait "$other" || true; echo "Race did not acquire its lock"; exit 1
}
expect(){ [ "$(q "$1")" = "$2" ] || { echo "FAIL $3"; exit 1; }; echo "$3 PASS"; }
R=$(suggest 'Accepted from concurrent tab')
S=$(q "select base from private.commentary_suggestions where reply_id=$R")
race_start "$OWNER" "select public.decide_commentary_suggestion($R,true,'$S')"
# The member was waiting behind the author's uncommitted decision. It must not erase the settled reply.
expect "begin; $(as_user "$MEMBER") select public.withdraw_commentary_suggestion($P,$C,$R); commit" f "Concurrent acceptance wins over stale withdrawal"
wait "$other"
expect "select count(*) from private.commentary_suggestions s join public.project_commentary_discussions d on d.id=s.reply_id join public.commentaries c on c.id=s.commentary_id where s.reply_id=$R and s.status='accepted' and d.resolved_at is not null and c.body='Accepted from concurrent tab'" 1 "Accepted wording and resolved discussion preserved"
R2=$(suggest 'Withdrawn from concurrent tab')
S2=$(q "select base from private.commentary_suggestions where reply_id=$R2")
race_start "$MEMBER" "select public.withdraw_commentary_suggestion($P,$C,$R2)"
# A stale acceptance should fail with the deliberate 55000 assertion.
"${PSQL[@]}" -q -c "begin; $(as_user "$OWNER") do \$\$ begin perform public.decide_commentary_suggestion($R2,true,'$S2');raise exception 'accepted withdrawn suggestion';exception when object_not_in_prerequisite_state then null;end \$\$; commit" >/dev/null
wait "$other"
expect "select count(*) from private.commentary_suggestions where reply_id=$R2" 0 "Concurrent withdrawal wins over stale acceptance"
expect "select body from public.commentaries where id=$C" 'Accepted from concurrent tab' "Original accepted wording retained"
clean
trap - EXIT
expect "select not exists(select 1 from auth.users where id in ('$OWNER','$MEMBER')) and not exists(select 1 from public.projects where slug='$SLUG') and not (select enabled from private.project_tool_controls where singleton)" t "Disposable suggestion race fixtures removed"
