-- #203: authoritative public catalog availability for section-shaped works.
-- Count text-bearing sections, not structural containers, and count English
-- across exact sections rather than inferring it from a declared manifest.
begin;
create function public.section_work_language_availability(p_work_ids bigint[])
returns table(work_id bigint,readable_units bigint,english_units bigint,languages text[])
language sql stable security invoker set search_path='' as $$
 with per_section as (
  select s.work_id,s.id,bool_or(split_part(lower(t.language_code),'-',1)='en') has_english,array_agg(distinct t.language_code) tags
  from public.sections s join public.section_texts t on t.section_id=s.id
  where s.work_id=any(p_work_ids) and cardinality(p_work_ids) between 1 and 100 and t.body !~ '^[[:space:] ]*$'
  group by s.work_id,s.id
 ), counts as (
  select work_id,count(*) readable_units,count(*) filter(where has_english) english_units from per_section group by work_id
 ), codes as (
  select work_id,array_agg(distinct tag order by tag) languages from per_section cross join lateral unnest(tags) tag group by work_id
 )
 select w.id,coalesce(c.readable_units,0),coalesce(c.english_units,0),coalesce(l.languages,'{}'::text[])
 from public.works w left join counts c on c.work_id=w.id left join codes l on l.work_id=w.id
 where w.id=any(p_work_ids) and cardinality(p_work_ids) between 1 and 100
 order by w.id
$$;
revoke all on function public.section_work_language_availability(bigint[]) from public,anon,authenticated,service_role;
grant execute on function public.section_work_language_availability(bigint[]) to anon,authenticated;
-- Exact passage text search on public, non-verse-shaped sections. Keep one
-- result per section, resolve its actual ancestor path, and never expose an
-- unbounded text scan result or a private project translation.
create function public.search_catalog_sections(p_query text,p_limit integer default 4)
returns table(work_slug text,work_title text,title text,segments text[],language_code text,direction text,detail text)
language sql stable security invoker set search_path='' as $$
 with recursive needle as (
   select lower(regexp_replace(regexp_replace(normalize(btrim(p_query),NFD),'[̀-֑ͯ-ְ֯-ֽֿׁ-ׂׄ-ׇׅؐ-ًؚ-ٰٟۖ-ۭ]','','g'),'[[:space:]]+',' ','g')) value
   where p_query is not null and char_length(p_query) between 2 and 120 and p_limit between 1 and 20
 ), matched as (
   select distinct on(s.id) s.id,s.work_id,s.parent_id,s.slug,s.title,w.slug work_slug,w.title work_title,w.sort_order,
      t.language_code,t.direction,left(t.body,180) detail
   from needle n cross join public.section_texts t
   join public.sections s on s.id=t.section_id join public.works w on w.id=s.work_id
   where char_length(n.value)>=2 and strpos(lower(regexp_replace(regexp_replace(normalize(t.body,NFD),'[̀-֑ͯ-ְ֯-ֽֿׁ-ׂׄ-ׇׅؐ-ًؚ-ٰٟۖ-ۭ]','','g'),'[[:space:]]+',' ','g')),n.value)>0
   order by s.id,(t.language_code=w.language_code) desc,t.language_code
 ), selected as (
   select * from matched order by sort_order,id limit case when p_limit between 1 and 20 then p_limit else 0 end
 ), trail as (
   select id result_id,work_id,id,parent_id,slug,1 depth,array[id] seen from selected
   union all
   select trail.result_id,trail.work_id,s.id,s.parent_id,s.slug,trail.depth+1,trail.seen||s.id
   from trail join public.sections s on s.id=trail.parent_id and s.work_id=trail.work_id
   where trail.depth<100 and not s.id=any(trail.seen)
 )
 select m.work_slug,m.work_title,m.title,array_agg(t.slug order by t.depth desc),m.language_code,m.direction,m.detail
 from selected m join trail t on t.result_id=m.id
 group by m.id,m.sort_order,m.work_slug,m.work_title,m.title,m.language_code,m.direction,m.detail
 having bool_or(t.parent_id is null)
 order by m.sort_order,m.id
$$;
revoke all on function public.search_catalog_sections(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.search_catalog_sections(text,integer) to anon,authenticated;
-- Original-only section translation projects are independent of the
-- canonical verse manuscript. Keep all edits private and permission-scoped.
create table private.section_translation_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.section_translation_controls default values;
-- Validate the primary language subtag, including ISO 639-1 two-letter
-- codes. Three-letter languages can be rare and valid even outside CLDR.
create function private.valid_section_language_tag(p_tag text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(char_length(p_tag)<=63 and p_tag ~ '^[a-z]{2,8}(-[a-z0-9]{1,8})*$'
  and split_part(p_tag,'-',1) not in ('und','mul','zxx')
  and (char_length(split_part(p_tag,'-',1))<>2 or split_part(p_tag,'-',1)=any(array['aa','ab','ae','af','ak','am','an','ar','as','av','ay','az','ba','be','bg','bh','bi','bm','bn','bo','br','bs','ca','ce','ch','co','cr','cs','cu','cv','cy','da','de','dv','dz','ee','el','en','eo','es','et','eu','fa','ff','fi','fj','fo','fr','fy','ga','gd','gl','gn','gu','gv','ha','he','hi','ho','hr','ht','hu','hy','hz','ia','id','ie','ig','ii','ik','io','is','it','iu','ja','jv','ka','kg','ki','kj','kk','kl','km','kn','ko','kr','ks','ku','kv','kw','ky','la','lb','lg','li','ln','lo','lt','lu','lv','mg','mh','mi','mk','ml','mn','mr','ms','mt','my','na','nb','nd','ne','ng','nl','nn','no','nr','nv','ny','oc','oj','om','or','os','pa','pi','pl','ps','pt','qu','rm','rn','ro','ru','rw','sa','sc','sd','se','sg','si','sk','sl','sm','sn','so','sq','sr','ss','st','su','sv','sw','ta','te','tg','th','ti','tk','tl','tn','to','tr','ts','tt','tw','ty','ug','uk','ur','uz','ve','vi','vo','wa','wo','xh','yi','yo','za','zh','zu'])),false)
$$;
revoke all on function private.valid_section_language_tag(text) from public,anon,authenticated,service_role;
create table private.project_section_translations(
 project_id bigint not null references public.projects(id) on delete cascade,
 section_id bigint not null references public.sections(id) on delete restrict,
 language_code text not null check(private.valid_section_language_tag(language_code)),
 body text not null check(char_length(btrim(body)) between 1 and 20000),
 updated_by uuid references auth.users(id) on delete set null,
 revision bigint not null check(revision>0),
 updated_at timestamptz not null default now(),
 primary key(project_id,section_id,language_code)
);
alter table private.section_translation_controls enable row level security;
alter table private.project_section_translations enable row level security;
create policy project_section_translation_read on private.project_section_translations for select to authenticated using(private.can_read(project_id));
create policy project_section_translation_write on private.project_section_translations for all to authenticated
 using(private.has_project_permission(project_id,'edit_translation'))
 with check(private.has_project_permission(project_id,'edit_translation') and updated_by=(select auth.uid()));
revoke all on private.section_translation_controls,private.project_section_translations from public,anon,authenticated,service_role;

create function private.section_translation_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.section_translation_controls where singleton),false)
$$;
revoke all on function private.section_translation_enabled() from public,anon,authenticated,service_role;
create function private.section_translation_eligible(p_section bigint) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.sections s join public.works w on w.id=s.work_id
  join public.section_texts t on t.section_id=s.id and lower(t.language_code)=lower(w.language_code)
  where s.id=p_section and private.valid_section_language_tag(lower(w.language_code)) and w.license in ('public-domain','cc-by-4.0') and length(btrim(w.attribution))>0 and w.source_url ~ '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$' and t.body !~ '^[[:space:] ]*$')
$$;
revoke all on function private.section_translation_eligible(bigint) from public,anon,authenticated,service_role;
create function public.section_translation_capability(p_section bigint) returns boolean language sql stable security definer set search_path='' as $$
 select private.section_translation_enabled() and private.section_translation_eligible(p_section)
$$;
revoke all on function public.section_translation_capability(bigint) from public,anon,authenticated,service_role;
grant execute on function public.section_translation_capability(bigint) to anon,authenticated;

create function public.my_project_section_translation(p_project bigint,p_section bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when private.identity_card_actor_allowed() and private.can_read(p_project) then
  jsonb_build_object('editable',public.section_translation_capability(p_section) and private.has_project_permission(p_project,'edit_translation') and public.has_current_legal_acceptance(auth.uid()),
  'items',coalesce((select jsonb_agg(jsonb_build_object('language',language_code,'body',body,'revision',revision) order by language_code)
   from private.project_section_translations where project_id=p_project and section_id=p_section),'[]'::jsonb)) end
$$;
revoke all on function public.my_project_section_translation(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_section_translation(bigint,bigint) to authenticated;

create function public.save_project_section_translation(p_project bigint,p_section bigint,p_language text,p_body text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); current_revision bigint; original_code text; next_revision bigint;
begin
 if not private.identity_card_actor_allowed() or p_project is null or p_section is null or p_revision is null or p_revision<0 or
 not private.valid_section_language_tag(p_language) or
 p_body is null or char_length(btrim(p_body)) not between 1 and 20000 or
 not public.section_translation_capability(p_section) or not private.has_project_permission(p_project,'edit_translation')
 or not public.has_current_legal_acceptance(caller) then return null;end if;
 select lower(w.language_code) into original_code from public.sections s join public.works w on w.id=s.work_id where s.id=p_section;
 if original_code is null or p_language=original_code then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_project::text||'/section/'||p_section::text,0));
 if not private.identity_card_actor_allowed() or not private.has_project_permission(p_project,'edit_translation') or not public.section_translation_capability(p_section) then return null;end if;
 select revision into current_revision from private.project_section_translations where project_id=p_project and section_id=p_section and language_code=p_language for update;
 if coalesce(current_revision,0)<>p_revision then return jsonb_build_object('conflict',true);end if;
 if current_revision is null and (select count(*) from private.project_section_translations where project_id=p_project and section_id=p_section)>=20 then return null;end if;
 next_revision:=p_revision+1;
 insert into private.project_section_translations(project_id,section_id,language_code,body,updated_by,revision)
 values(p_project,p_section,p_language,p_body,caller,next_revision)
 on conflict(project_id,section_id,language_code) do update set body=excluded.body,updated_by=excluded.updated_by,revision=excluded.revision,updated_at=now();
 return public.my_project_section_translation(p_project,p_section);
end $$;
revoke all on function public.save_project_section_translation(bigint,bigint,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.save_project_section_translation(bigint,bigint,text,text,bigint) to authenticated;

-- Authorized work/section export: exact ordered original-bearing sections
-- with the project's own translations, bounded before PDF rendering.
create function public.my_project_section_work_export(p_project bigint,p_work bigint,p_section bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare w public.works%rowtype; items jsonb; item_count bigint; total_bytes bigint;
begin
 if not private.identity_card_actor_allowed() or not private.can_read(p_project) then return null;end if;
 select * into w from public.works where id=p_work and license in ('public-domain','cc-by-4.0') and length(btrim(attribution))>0 and source_url ~ '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$';
 if not found then return null;end if;
 if p_section is not null and not exists(select 1 from public.sections where id=p_section and work_id=p_work) then return null;end if;
 if not private.section_translation_enabled() and not exists(select 1 from private.project_section_translations t join public.sections s on s.id=t.section_id where t.project_id=p_project and s.work_id=p_work) and not exists(select 1 from private.project_section_starts st join public.sections s on s.id=st.section_id where st.project_id=p_project and s.work_id=p_work) then return null;end if;
 with recursive outline as (
   select id,work_id,parent_id,title, array[sort_order::bigint,id] ord,array[title] trail from public.sections where work_id=p_work and parent_id is null
   union all select s.id,s.work_id,s.parent_id,s.title,o.ord||array[s.sort_order::bigint,s.id],o.trail||s.title
   from outline o join public.sections s on s.work_id=o.work_id and s.parent_id=o.id
 ), printable as (
   select o.id,o.title,o.ord,o.trail,t.language_code,t.direction,t.body
   from outline o join public.section_texts t on t.section_id=o.id and lower(t.language_code)=lower(w.language_code)
   where (p_section is null or o.id=p_section) and t.body !~ '^[[:space:] ]*$'
   order by o.ord limit 101
 ), aggregate as (
   select p.*,coalesce((select jsonb_agg(jsonb_build_object('language',language_code,'body',body) order by language_code)
   from private.project_section_translations where project_id=p_project and section_id=p.id),'[]'::jsonb) translations
   from printable p
 ), sizes as (
   select count(*) n,coalesce(sum(octet_length(body)+octet_length(translations::text)),0) bytes from aggregate
 ), packed as (
   select jsonb_agg(jsonb_build_object('title',title,'trail',trail,'language',language_code,'direction',direction,'original',body,'translations',translations) order by ord) data
   from aggregate cross join sizes where sizes.n<=100 and sizes.bytes<=200000
 )
 select sizes.n,sizes.bytes,packed.data into item_count,total_bytes,items from sizes cross join packed;
 if item_count>100 or total_bytes>200000 then return jsonb_build_object('tooLarge',true);end if;
 return jsonb_build_object('title',w.title,'license',w.license,'attribution',w.attribution,'sourceUrl',w.source_url,'items',coalesce(items,'[]'::jsonb));
end $$;
revoke all on function public.my_project_section_work_export(bigint,bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_section_work_export(bigint,bigint,bigint) to authenticated;

-- A project created from an original section reopens that exact source,
-- rather than silently returning the new translator to Genesis.
create table private.project_section_starts(
 project_id bigint primary key references public.projects(id) on delete cascade,
 section_id bigint not null references public.sections(id) on delete restrict
);
alter table private.project_section_starts enable row level security;
revoke all on private.project_section_starts from public,anon,authenticated,service_role;
create function public.create_section_translation_project(p_slug text,p_title text,p_description text,p_section bigint) returns text
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); created bigint;
begin
 if not private.identity_card_actor_allowed() or not public.has_current_legal_acceptance(caller) or not public.section_translation_capability(p_section)
 or p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug)>150
 or p_title is null or char_length(btrim(p_title)) not between 1 and 200 or p_description is null or char_length(p_description)>5000 then return null;end if;
 insert into public.projects(slug,title,description,owner_id) values(p_slug,btrim(p_title),p_description,caller) returning id into created;
 insert into private.project_section_starts(project_id,section_id) values(created,p_section);
 return p_slug;
end $$;
revoke all on function public.create_section_translation_project(text,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.create_section_translation_project(text,text,text,bigint) to authenticated;
create function public.my_project_section_starts() returns table(project_id bigint,work_slug text,segments text[])
language sql stable security definer set search_path='' as $$
 with recursive walk as (
  select st.project_id,s.work_id,s.id,s.parent_id,s.slug,1 depth,array[s.id] seen from private.project_section_starts st join public.sections s on s.id=st.section_id
   where private.identity_card_actor_allowed() and private.can_read(st.project_id)
  union all select walk.project_id,walk.work_id,s.id,s.parent_id,s.slug,walk.depth+1,walk.seen||s.id
   from walk join public.sections s on s.id=walk.parent_id and s.work_id=walk.work_id
   where walk.depth<100 and not s.id=any(walk.seen)
 )
 select walk.project_id,w.slug,array_agg(walk.slug order by walk.depth desc) from walk join public.works w on w.id=walk.work_id
 group by walk.project_id,w.slug having bool_or(walk.parent_id is null)
$$;
revoke all on function public.my_project_section_starts() from public,anon,authenticated,service_role;
grant execute on function public.my_project_section_starts() to authenticated;

-- Surviving original-only section translations count as manuscript work,
-- subject to the same explicit publication-credit permissions.
create or replace function private.project_manuscript_contributors(p_project bigint)
returns table(user_id uuid,editor boolean,translator boolean)
language sql stable security definer set search_path='' as $$
 select w.user_id,bool_or(w.editor),bool_or(w.translator) from (
   select c.author_id user_id,true editor,false translator from public.commentaries c where c.project_id=p_project
   union all select a.credit_author_id,true,false from public.chapter_intro_articles a where a.project_id=p_project
   union all select t.updated_by,false,true from public.project_verse_translations t where t.project_id=p_project and t.is_edited
   union all select t.updated_by,false,true from private.project_section_translations t where t.project_id=p_project
 ) w where w.user_id is not null group by w.user_id
$$;
revoke all on function private.project_manuscript_contributors(bigint) from public,anon,authenticated,service_role;
commit;
