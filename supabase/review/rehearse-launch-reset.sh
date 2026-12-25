#!/usr/bin/env bash
# Proves the avatar and icon reset can be undone. In throwaway local databases only: applies every migration before the
# reset, saves old avatars, icons and a published project, runs the reset (one file, then both), saves new ones, runs
# launch-reset-undo.sql, and compares the whole schema and every row with the start (not a profile's last-edited time).
# Requires PostgreSQL 16 as for scripts/test-schema.sh.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; WORK="$(mktemp -d)"; START=drashx_reset_start; DB=drashx_reset_try
AS=(sudo -u postgres); Q=("${AS[@]}" psql -q -v ON_ERROR_STOP=1)
trap '"${AS[@]}" dropdb --if-exists $DB; "${AS[@]}" dropdb --if-exists $START; rm -rf "$WORK"' EXIT
"${AS[@]}" dropdb --if-exists $START 2>/dev/null; "${AS[@]}" dropdb --if-exists $DB 2>/dev/null
"${Q[@]}" -d postgres -c "drop role if exists drashx_metrics_budget_owner, drashx_metrics_reserver" # fails while another local copy of the schema exists
"${AS[@]}" createdb $START
"${Q[@]}" -d $START < "$ROOT/supabase/tests/auth_stub.sql" >/dev/null 2>&1
for file in "$ROOT"/supabase/migrations/*.sql; do
  if [[ "$(basename "$file")" < 20261225140000 ]]; then "${Q[@]}" -d $START < "$file" >/dev/null 2>&1; fi
done
"${Q[@]}" -d $START >/dev/null <<'SQL'
insert into auth.users(id) select ('77000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4) n;
update private.custom_avatar_controls set enabled=true;update private.custom_avatar_expanded_controls set enabled=true;
update private.custom_avatar_slots_controls set enabled=true;update private.project_icon_builder_controls set enabled=true;
do $$ declare old jsonb:='{"kind":"custom","version":2,"presentation":"neutral","ageAppearance":"adult","skin":"medium","shirt":"button-up","shirtColor":"navy","eyes":"almond","eyeColor":"brown","nose":"straight","mouth":"soft-smile","hair":"mohawk","hairColor":"black-green","facialHair":"none","facialHairColor":"brown","glasses":"none","earrings":"gauge-large","necklace":"none","jewelryColor":"gold","accessory":"none","headwear":"none","headwearColor":"navy","background":"blue","faceShape":"automatic","expression":"automatic","peyot":"none","lipstick":"none","lipstickColor":"rose","freckles":"24-dark","mole":"none","eyebrowThickness":"natural","eyebrowShape":"natural","audio":"headphones","neckwear":"necktie","badge":"name-badge","hairAccessory":"hair-clip"}';
 u uuid[]:=array(select id from auth.users order by id);p bigint[];
begin
 insert into public.public_profile_drafts(user_id,handle,avatar_style,show_avatar_public,show_avatar_project,updated_at) values
  (u[1],private.ensure_username(u[1]),old,true,true,'2026-12-01'),(u[2],private.ensure_username(u[2]),'{"background":"blue","foreground":"navy","icon":"book","letter":null}',false,true,'2026-12-02'),
  (u[3],private.ensure_username(u[3]),null,false,false,'2026-12-03');
 insert into private.registration_avatar_pending(user_id,recipe) values(u[4],old);
 insert into public.projects(slug,title,owner_id) values('one','One',u[1]),('two','Two',u[2]),('three','Three',u[2]);
 p:=array(select id from public.projects order by id);
 alter table public.project_badges disable trigger user;
 insert into public.project_badges(project_id,shape,fill,symbol,ink,letter,icon_config) values
  (p[1],'folder','gold','letter','navy','ש','{"schemaVersion":1,"frame":"shield","palette":"vibrant-spectrum","texture":"linen","emblem":"menorah-light","accent":"pill","overlayMode":"hybrid","monogramText":"ש","font":"hebrew-display","fontWeight":700,"tracking":"normal","badgeText":"VOL I","emblemScale":1.04}'),
  (p[2],'book','teal','star','white',null,null);
 alter table public.project_badges enable trigger user;
 insert into private.project_publications(project_id,published,revision,title,badge,consented_by,consented_at)
  values(p[1],true,3,'One',private.project_public_badge(p[1]),u[1],now()) on conflict(project_id) do update set published=true,revision=3,title='One',badge=excluded.badge,consented_by=excluded.consented_by,consented_at=excluded.consented_at;
end $$;
SQL
snapshot() { "${AS[@]}" pg_dump --schema=public --schema=private --no-comments -s "$1" | grep -v '^\\\|^--\|^$' > "$2.schema"
  "${AS[@]}" pg_dump --schema=public --schema=private --schema=auth -a --inserts "$1" 2>/dev/null | grep '^INSERT\|setval' | sed "/public_profile_drafts/s/'20[0-9-]* [0-9:.]*+00'/'edited'/" | LC_ALL=C sort > "$2.rows"; }
snapshot $START "$WORK/start"
NEW='{"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"}'
FILES=("$ROOT"/supabase/migrations/202612251[45]0000_*.sql)
for ((count=1;count<=${#FILES[@]};count++)); do
  "${AS[@]}" createdb -T $START $DB
  for ((i=0;i<count;i++)); do "${Q[@]}" -d $DB < "${FILES[$i]}" >/dev/null; done
  [ "$("${AS[@]}" psql -d $DB -Atc "select (select count(*) from public.public_profile_drafts where avatar_style is not null)+(select count(*) from public.project_badges)+(select count(*) from private.registration_avatar_pending)+(select count(*) from private.project_publications where badge is not null)")" = 0 ]
  "${Q[@]}" -d $DB >/dev/null <<SQL
update public.public_profile_drafts set avatar_style='$NEW' where user_id in ('77000000-0000-4000-8000-000000000001','77000000-0000-4000-8000-000000000003');
alter table public.project_badges disable trigger sync_public_project_badge;
insert into public.project_badges(project_id,shape,fill,symbol$([ $count = 1 ] && echo ,ink)) select id,'circle','none','star'$([ $count = 1 ] && echo ",'line'") from public.projects;
alter table public.project_badges enable trigger sync_public_project_badge;
SQL
  "${Q[@]}" -d $DB < "$ROOT/supabase/review/launch-reset-undo.sql" >/dev/null 2>&1
  snapshot $DB "$WORK/undone"
  diff "$WORK/start.schema" "$WORK/undone.schema"; diff "$WORK/start.rows" "$WORK/undone.rows"
  echo "$count of ${#FILES[@]} reset file(s): undone, schema and $(wc -l < "$WORK/start.rows") rows identical."
  "${AS[@]}" dropdb $DB
done
