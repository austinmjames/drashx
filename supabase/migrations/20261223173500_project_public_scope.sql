-- #417: explicitly reviewed public scope and weighted distinct verse completion.
begin;
create table private.project_public_scope_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_public_scope_controls default values;
alter table private.project_public_scope_controls enable row level security;
revoke all on private.project_public_scope_controls from public,anon,authenticated,service_role;
alter table private.project_publications add column scope_keys text[],add column scope_snapshot jsonb;
create function private.project_public_scope_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled() and coalesce((select enabled from private.project_public_scope_controls where singleton),false)
$$;
revoke all on function private.project_public_scope_enabled() from public,anon,authenticated,service_role;
-- Named editions are private until the owner explicitly approves these names.
-- The optional family schema is later, so discover its availability safely.
create function private.project_scope_translation_name(p_project bigint,p_work bigint) returns text
language plpgsql stable security definer set search_path='' as $$
declare result text;family_enabled boolean:=false;
begin
 if not coalesce((select enabled from private.named_translation_controls where singleton),false) then return null;end if;
 if to_regclass('private.project_translation_family_controls') is not null then
  execute 'select coalesce((select enabled from private.project_translation_family_controls where singleton),false)' into family_enabled;
 end if;
 if family_enabled and to_regclass('private.project_translation_families') is not null and to_regclass('private.project_translation_family_members') is not null then
  execute 'select coalesce(f.display_name,e.display_name) from private.project_named_translation_editions e left join private.project_translation_family_members m on m.project_id=e.project_id and m.edition_id=e.id left join private.project_translation_families f on f.project_id=m.project_id and f.id=m.family_id where e.project_id=$1 and e.work_id=$2' into result using p_project,p_work;
 else select display_name into result from private.project_named_translation_editions where project_id=p_project and work_id=p_work;end if;
 return private.clean_named_translation(result);
end $$;
revoke all on function private.project_scope_translation_name(bigint,bigint) from public,anon,authenticated,service_role;
-- Only catalog books with actual positive verse rows are eligible.
-- Taxonomy keys mirror app/projects/new/project-book-taxonomy and scripts/catalog.
create function private.project_scope_catalog(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 with entries as materialized(select verse_id,end_verse_id from public.commentaries where project_id=p_project),
 covered as materialized(
 select verse_id from entries
 union select v.id from entries e join public.verses a on a.id=e.verse_id join public.verses z on z.id=e.end_verse_id and z.chapter_id=a.chapter_id join public.verses v on v.chapter_id=a.chapter_id and (v.number,v.suffix)>(a.number,a.suffix) and (v.number,v.suffix)<=(z.number,z.suffix)
 union select verse_id from public.project_verse_translations where project_id=p_project and is_edited
 ), rows as materialized(
  select b.id,b.work_id,b.title,b.sort_order,w.sort_order work_order,w.slug work_slug,w.title work_title,b.osis_code,
   count(distinct v.id) total,count(distinct v.id) filter(where cv.verse_id is not null) covered
  from public.books b join public.works w on w.id=b.work_id join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id and v.number>0
  left join covered cv on cv.verse_id=v.id group by b.id,w.id
 ), classified as materialized(
  select r.*,
   case work_slug when 'tanakh' then 'tanakh' when 'nt' then 'new-testament' else 'work:'||work_id::text end root_key,
   case work_slug when 'tanakh' then 'Tanakh' when 'nt' then 'New Testament' else work_title end root_title,
   case
     when work_slug='tanakh' and osis_code in ('Gen','Exod','Lev','Num','Deut') then 'torah'
     when work_slug='tanakh' and osis_code in ('Josh','Judg','1Sam','2Sam','1Kgs','2Kgs','Isa','Jer','Ezek','Hos','Joel','Amos','Obad','Jonah','Mic','Nah','Hab','Zeph','Hag','Zech','Mal') then 'neviim'
     when work_slug='tanakh' then 'ketuvim'
     when work_slug='nt' and osis_code in ('Matt','Mark','Luke','John') then 'gospels'
     when work_slug='nt' and osis_code='Acts' then 'acts'
     when work_slug='nt' and osis_code='Rev' then 'revelation'
     when work_slug='nt' then 'epistles'
   end child_key,
   private.project_scope_translation_name(p_project,work_id) translation
  from rows r
 ), nodes as (
  select root_key key,null::text parent,root_title title,min(work_order) work_order,0 depth,0 sort_order, array_agg(id order by id) ids,sum(total) total,sum(covered) covered,max(translation) translation from classified group by root_key,root_title
  union all
  select child_key,root_key,case child_key when 'torah' then 'Torah' when 'neviim' then 'Prophets' when 'ketuvim' then 'Writings' when 'gospels' then 'Gospels' when 'acts' then 'Acts' when 'epistles' then 'Epistles' when 'revelation' then 'Revelation' end,
   min(work_order),1,min(sort_order),array_agg(id order by id),sum(total),sum(covered),max(translation)
  from classified where child_key is not null group by child_key,root_key
  union all
  select 'book:'||id::text,coalesce(child_key,root_key),title,work_order,2,sort_order,array[id],total,covered,translation from classified
 )
 select coalesce(jsonb_agg(jsonb_build_object('key',key,'parent',parent,'title',title,'ids',ids,'total',total,'covered',covered,'translation',translation) order by work_order,depth,sort_order,key),'[]'::jsonb) from nodes
$$;
revoke all on function private.project_scope_catalog(bigint) from public,anon,authenticated,service_role;
-- Reject unknown and overlapping keys. Only selected nonoverlapping rows
-- contribute. Weighted total = sum distinct covered verses / sum verse rows.
create function private.project_scope_snapshot(p_project bigint,p_keys text[],p_show_scope boolean,p_show_completion boolean,p_show_names boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare catalog jsonb; selected jsonb; count_ids bigint; distinct_ids bigint; result jsonb;
begin
 if p_keys is null or cardinality(p_keys)>200 or p_show_scope is null or p_show_completion is null or p_show_names is null or (p_show_names and not p_show_scope) then return null;end if;
 if not p_show_scope and not p_show_completion then return case when cardinality(p_keys)=0 then jsonb_build_object('scope',false,'completion',false,'names',false,'items','[]'::jsonb,'total',null) end;end if;
 if cardinality(p_keys)<1 or array_position(p_keys,null) is not null then return null;end if;
 catalog:=private.project_scope_catalog(p_project);
 select jsonb_agg(n order by ord) into selected from jsonb_array_elements(catalog) with ordinality t(n,ord) where n->>'key'=any(p_keys);
 if selected is null or jsonb_array_length(selected)<>cardinality(p_keys) then return null;end if;
 select count(*),count(distinct id) into count_ids,distinct_ids from jsonb_array_elements(selected) item cross join lateral jsonb_array_elements_text(item->'ids') i(id);
 if count_ids<>distinct_ids then return null;end if;
 select jsonb_build_object('scope',p_show_scope,'completion',p_show_completion,'names',p_show_names,
  'items',case when p_show_scope then jsonb_agg(jsonb_build_object('title',item->>'title','total',case when p_show_completion then item->'total' end,'covered',case when p_show_completion then item->'covered' end,'translation',case when p_show_names then item->'translation' end) order by ord) else '[]'::jsonb end,
  'total',case when p_show_completion then jsonb_build_object('covered',sum((item->>'covered')::bigint),'total',sum((item->>'total')::bigint)) end)
 into result from jsonb_array_elements(selected) with ordinality t(item,ord);
 return result;
end $$;
revoke all on function private.project_scope_snapshot(bigint,text[],boolean,boolean,boolean) from public,anon,authenticated,service_role;
create function public.my_project_scope_catalog(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalog',private.project_scope_catalog(p_project),'keys',coalesce(s.scope_keys,'{}'::text[]),'snapshot',s.scope_snapshot)
 from public.projects p left join private.project_publications s on s.project_id=p.id and s.published and s.consented_by=p.owner_id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id) and private.community_actor_allowed() and private.project_public_scope_enabled()
$$;
revoke all on function public.my_project_scope_catalog(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_scope_catalog(bigint) to authenticated;
-- Older clients, withdrawal and owner transfer must clear prior scope on a
-- revision change, not silently preserve outdated approved scope.
create function private.clear_public_scope_on_revision() returns trigger language plpgsql set search_path='' as $$
begin if old.revision is distinct from new.revision then new.scope_keys:=null;new.scope_snapshot:=null;end if;return new;end $$;
revoke all on function private.clear_public_scope_on_revision() from public,anon,authenticated,service_role;
create trigger clear_public_scope_on_revision before update on private.project_publications for each row execute function private.clear_public_scope_on_revision();
create function public.set_my_project_publication_scoped(p_project bigint,p_revision bigint,p_title text,p_about text,p_badge jsonb,p_start_date date,p_collaborator_count bigint,p_progress jsonb,p_show_public_works boolean,p_keys text[],p_show_scope boolean,p_show_completion boolean,p_show_names boolean,p_reviewed jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare current_snapshot jsonb;
begin
 if not private.project_public_scope_enabled() or not private.community_actor_allowed() or not private.is_owner(p_project) then return false;end if;
 perform 1 from public.projects where id=p_project and owner_id=auth.uid() for no key update;
 if not found then return false;end if;
 current_snapshot:=private.project_scope_snapshot(p_project,p_keys,p_show_scope,p_show_completion,p_show_names);
 if current_snapshot is null or current_snapshot is distinct from p_reviewed then return false;end if;
 if not public.set_my_project_publication_details(p_project,p_revision,p_title,p_about,p_badge,p_start_date,p_collaborator_count,p_progress,p_show_public_works) then return false;end if;
 update private.project_publications set scope_keys=case when p_show_scope or p_show_completion then p_keys end,scope_snapshot=case when p_show_scope or p_show_completion then current_snapshot end where project_id=p_project;
 return true;
end $$;
revoke all on function public.set_my_project_publication_scoped(bigint,bigint,text,text,jsonb,date,bigint,jsonb,boolean,text[],boolean,boolean,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.set_my_project_publication_scoped(bigint,bigint,text,text,jsonb,date,bigint,jsonb,boolean,text[],boolean,boolean,boolean,jsonb) to authenticated;
-- The only anonymous path is the existing reviewed publication allowlist.
create or replace function public.read_published_project(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('public_id',s.public_id,'title',s.title,'about',s.about,'badge',s.badge,
 'start_date',s.start_date,'collaborator_count',s.collaborator_count,'progress',s.progress,'show_public_works',s.show_public_works,
 'support_url',case when private.project_support_enabled() and l.configured_owner=p.owner_id and private.valid_project_support_url(l.url) then nullif(l.url,'') end,
 'scope_summary',case when private.project_public_scope_enabled() then s.scope_snapshot end)
 from private.project_publications s join public.projects p on p.id=s.project_id left join private.project_support_links l on l.project_id=p.id
 where s.public_id=p_public_id and s.published and s.consented_by=p.owner_id and s.consented_at is not null and private.project_publication_enabled()
$$;
revoke all on function public.read_published_project(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_published_project(uuid) to anon,authenticated;
commit;
