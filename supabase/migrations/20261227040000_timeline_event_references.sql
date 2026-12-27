-- #724, #695: project timelines may point to events of the research timeline ("event:…"), as well as the first fourteen.
-- The shape is checked here; the app checks that the event exists. No stored row changes.
begin;
create or replace function private.valid_project_timeline_events(p_events jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare e jsonb; ids text[]:='{}'; start_year integer; end_year integer; hebrew_year integer;
begin
 if p_events is null or jsonb_typeof(p_events)<>'array' or octet_length(p_events::text)>180000 then return false; end if;
 if jsonb_array_length(p_events)>100 then return false; end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if jsonb_typeof(e)<>'object' or not(e ?& array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId']) or (e-array['id','title','group','opinion','startYear','endYear','hebrewYear','approximate','note','catalogId'])<>'{}'::jsonb then return false; end if;
  if jsonb_typeof(e->'id')<>'string' or (e->>'id') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or (e->>'id')=any(ids) then return false; end if;
  ids:=array_append(ids,e->>'id');
  if jsonb_typeof(e->'title')<>'string' or char_length(btrim(e->>'title')) not between 1 and 120 or jsonb_typeof(e->'group')<>'string' or char_length(e->>'group')>120 or jsonb_typeof(e->'opinion')<>'string' or char_length(e->>'opinion')>120 or jsonb_typeof(e->'note')<>'string' or char_length(e->>'note')>800 or jsonb_typeof(e->'approximate')<>'boolean' then return false; end if;
  if jsonb_typeof(e->'catalogId') not in ('string','null') or (e->>'catalogId' is not null and (e->>'catalogId') not in ('timeline:qarqar','timeline:samaria','timeline:lachish','timeline:jerusalem-first-temple','timeline:cyrus-babylon','timeline:herod','timeline:titus','narrative:0','narrative:1','narrative:2','narrative:3','narrative:4','narrative:5','narrative:6') and ((e->>'catalogId') !~ '^event:[a-z0-9]+(-[a-z0-9]+)*$' or char_length(e->>'catalogId')>100)) then return false; end if;
  if jsonb_typeof(e->'startYear') not in ('number','null') or jsonb_typeof(e->'endYear') not in ('number','null') or jsonb_typeof(e->'hebrewYear') not in ('number','null') then return false; end if;
  if coalesce(e->>'startYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'endYear','0') !~ '^-?[0-9]{1,5}$' or coalesce(e->>'hebrewYear','0') !~ '^[0-9]{1,5}$' then return false; end if;
  start_year:=(e->>'startYear')::integer; end_year:=(e->>'endYear')::integer; hebrew_year:=(e->>'hebrewYear')::integer;
  if (start_year is null)<>(end_year is null) or start_year=0 or end_year=0 or start_year<-10000 or end_year>10000 or start_year>end_year or hebrew_year not between 1 and 20000 then return false; end if;
 end loop;
 return true;
end $$;
commit;
