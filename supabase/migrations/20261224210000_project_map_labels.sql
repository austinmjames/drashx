-- #494: a project map may name its markers on the map itself. Without the key, markers stay numbered,
-- so every saved map keeps its look. Public snapshots read only points and routes and do not change.
begin;
create or replace function private.valid_project_map(p_doc jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare p jsonb; r jsonb; w jsonb; ids text[]:='{}'; cat_ids text[]:='{}'; route_ids text[]:='{}'; k text;
begin
 if jsonb_typeof(p_doc) is distinct from 'object' or (p_doc-array['points','routes','display'])<>'{}'::jsonb
 or (p_doc ? 'display' and p_doc->>'display' is distinct from 'labels')
 or jsonb_typeof(p_doc->'points') is distinct from 'array' or jsonb_typeof(p_doc->'routes') is distinct from 'array'
 or octet_length(p_doc::text)>60000 or jsonb_array_length(p_doc->'points')>80 or jsonb_array_length(p_doc->'routes')>10 then return false; end if;
 for p in select value from jsonb_array_elements(p_doc->'points') loop
  if jsonb_typeof(p) is distinct from 'object' or coalesce(p->>'id','')!~'^[a-f0-9-]{36}$' or p->>'id'=any(ids)
    or jsonb_typeof(p->'label') is distinct from 'string' or char_length(btrim(p->>'label')) not between 1 and 120
    or jsonb_typeof(p->'note') is distinct from 'string' or char_length(p->>'note')>500
    or coalesce(p->>'icon','') not in ('pin','event','city','mountain')
    then return false;end if;
  ids:=array_append(ids,p->>'id');
  if p->>'kind'='catalog' then
   if (p-array['id','kind','label','note','icon','catalogId','modernId'])<>'{}'::jsonb
    or coalesce(p->>'catalogId','')!~'^place:[a-f0-9]{24}$' or coalesce(p->>'modernId','')!~'^[a-zA-Z0-9_-]{1,64}$' then return false;end if;
   k:= (p->>'catalogId')||':'||(p->>'modernId');
   if k=any(cat_ids) then return false;end if;cat_ids:=array_append(cat_ids,k);
  elsif p->>'kind'='custom' then
   if (p-array['id','kind','label','note','icon','latitude','longitude','certainty','source'])<>'{}'::jsonb
    or jsonb_typeof(p->'latitude') is distinct from 'number' or jsonb_typeof(p->'longitude') is distinct from 'number'
    or (p->>'latitude')::numeric not between -90 and 90 or (p->>'longitude')::numeric not between -180 and 180
    or coalesce(p->>'certainty','') not in ('approximate','user-entered') or jsonb_typeof(p->'source') is distinct from 'string' or char_length(p->>'source')>500 then return false;end if;
  else return false;end if;
 end loop;
 for r in select value from jsonb_array_elements(p_doc->'routes') loop
  if jsonb_typeof(r) is distinct from 'object' or (r-array['id','label','waypoints','style','note'])<>'{}'::jsonb
   or coalesce(r->>'id','')!~'^[a-f0-9-]{36}$' or r->>'id'=any(route_ids)
   or jsonb_typeof(r->'label') is distinct from 'string' or char_length(btrim(r->>'label')) not between 1 and 120
   or jsonb_typeof(r->'note') is distinct from 'string' or char_length(r->>'note')>500
   or coalesce(r->>'style','') not in ('solid','dash','dot') or jsonb_typeof(r->'waypoints') is distinct from 'array'
   or jsonb_array_length(r->'waypoints') not between 2 and 40 then return false;end if;
  route_ids:=array_append(route_ids,r->>'id');
  for w in select value from jsonb_array_elements(r->'waypoints') loop
   if jsonb_typeof(w) is distinct from 'string' or not (w#>>'{}'=any(ids)) then return false;end if;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;
revoke all on function private.valid_project_map(jsonb) from public,anon,authenticated,service_role;
commit;
