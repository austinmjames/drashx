-- #280: start a project from your own work, including work in projects you have left.
-- Off until private.work_import_controls.enabled is set. While it is off nothing is copied or kept.
-- The source project is never changed. The new project is private and holds no one else's words.
begin;
create table private.work_import_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.work_import_controls(singleton,enabled) values(true,false);
-- What a person wrote in a project, kept for them at the moment they leave it. Only they can use or delete it.
create table private.saved_work(
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id bigint not null,
 project_title text not null,
 items jsonb not null check(jsonb_typeof(items)='array'),
 saved_at timestamptz not null default now(),
 primary key(user_id,project_id)
);
do $$ declare t text; begin
 foreach t in array array['work_import_controls','saved_work'] loop
  execute format('alter table private.%I enable row level security',t);
  execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;
create function private.work_import_on() returns boolean language sql stable security definer set search_path=''
as $$ select coalesce((select enabled from private.work_import_controls where singleton),false) $$;
-- A copy must not point back into the old project: article links become their words, internal links and images go.
create function private.portable_doc(p_node jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare r jsonb:=p_node;
begin
 if jsonb_typeof(p_node)<>'object' then return p_node;end if;
 if p_node->>'type'='image' then return null;end if;
 if p_node->>'type'='articleReference' then
  return jsonb_build_object('type','text','text',coalesce(nullif(p_node#>>'{attrs,label}',''),'Article'));
 end if;
 if jsonb_typeof(r->'marks')='array' then
  r:=jsonb_set(r,'{marks}',coalesce((select jsonb_agg(m.v order by m.o) from jsonb_array_elements(r->'marks') with ordinality m(v,o)
   where not (coalesce(m.v#>>'{attrs,href}','') ~* '^(https?://[^/]*drashx\.com)?/(projects|p|review|messages)(/|$|\?)')),'[]'::jsonb));
  if r->'marks'='[]'::jsonb then r:=r-'marks';end if;
 end if;
 if jsonb_typeof(r->'content')='array' then
  r:=jsonb_set(r,'{content}',coalesce((select jsonb_agg(x.v order by x.o) from (select private.portable_doc(c.v) v,c.o from jsonb_array_elements(r->'content') with ordinality c(v,o)) x where x.v is not null),'[]'::jsonb));
 end if;
 return r;
end $$;
-- One person's own work in one project. `own` is false when the history shows someone else saved it too.
create function private.own_work(p_user uuid,p_project bigint) returns table(kind text,key text,own boolean,item jsonb)
language sql stable security definer set search_path='' as $$
 select 'commentary',c.id::text,not exists(select 1 from private.project_revisions r where r.project_id=p_project and r.kind='commentary' and r.entity_id=c.id and r.replaced_by is distinct from p_user),
  jsonb_build_object('verse',c.verse_id,'end',c.end_verse_id,'kind',c.kind,'lemma',c.lemma,'title',c.title,'body',c.body,'doc',private.portable_doc(c.body_doc),'order',c.sort_order,
   'notes',coalesce((select jsonb_agg(jsonb_build_object('n',f.sort_order,'body',f.body) order by f.sort_order) from public.commentary_footnotes f where f.commentary_id=c.id),'[]'::jsonb))
 from public.commentaries c where c.project_id=p_project and c.author_id=p_user
 union all
 select 'translation','v'||t.verse_id,not exists(select 1 from private.project_revisions r where r.project_id=p_project and r.kind='translation' and r.entity_id=t.verse_id and r.replaced_by is distinct from p_user),
  jsonb_build_object('verse',t.verse_id,'body',t.body,
   'notes',coalesce((select jsonb_agg(jsonb_build_object('n',f.sort_order,'body',f.body) order by f.sort_order) from public.project_verse_translation_footnotes f where f.project_id=p_project and f.verse_id=t.verse_id),'[]'::jsonb))
 from public.project_verse_translations t where t.project_id=p_project and t.updated_by=p_user and t.is_edited
 union all
 select 'translation','s'||s.section_id||':'||s.language_code,true,jsonb_build_object('section',s.section_id,'language',s.language_code,'body',s.body,'notes','[]'::jsonb)
 from private.project_section_translations s where s.project_id=p_project and s.updated_by=p_user
 union all
 select 'article',a.id::text,not exists(select 1 from private.project_revisions r where r.project_id=p_project and r.kind='article' and r.entity_id=a.id and r.replaced_by is distinct from p_user),
  jsonb_build_object('scope',a.scope,'book',a.book_id,'chapter',a.chapter_id,'section',a.section_id,'title',a.title,'body',a.body,'doc',private.portable_doc(a.body_doc),'hide',a.hide_title,'order',a.position)
 from public.chapter_intro_articles a where a.project_id=p_project and a.credit_author_id=p_user
$$;
-- Runs before any cleanup, because removing a member deletes the membership first.
-- Deleting a whole project or an account keeps nothing.
create function private.keep_own_work() returns trigger language plpgsql security definer set search_path='' as $$
declare v_title text;v_items jsonb;
begin
 if not private.work_import_on() then return old;end if;
 select p.title into v_title from public.projects p where p.id=old.project_id;
 if v_title is null or not exists(select 1 from auth.users u where u.id=old.user_id) then return old;end if;
 select jsonb_agg(jsonb_build_object('kind',w.kind,'key',w.key,'item',w.item)) into v_items from private.own_work(old.user_id,old.project_id) w where w.own;
 if v_items is not null then
  insert into private.saved_work(user_id,project_id,project_title,items) values(old.user_id,old.project_id,v_title,v_items)
   on conflict(user_id,project_id) do update set project_title=excluded.project_title,items=excluded.items,saved_at=now();
 end if;
 return old;
end $$;
create trigger keep_own_work before delete on public.project_members for each row execute function private.keep_own_work();

create function private.work_import_user() returns uuid language plpgsql stable security definer set search_path='' as $$ begin
 if auth.uid() is null or not private.work_import_on() or not private.identity_card_actor_allowed() or not coalesce(public.has_current_legal_acceptance(auth.uid()),false) then
  raise exception 'Import is unavailable' using errcode='42501';end if;
 return auth.uid();
end $$;
-- Reads each chosen source again at the moment of use. A project counts only while I am a member; otherwise only my saved copy does.
create function private.chosen_work(p_user uuid,p_sources text[],p_kinds text[]) returns table(source text,rank integer,project bigint,kind text,key text,own boolean,item jsonb)
language sql stable security definer set search_path='' as $$
 with chosen as (select s.v source,s.o::integer rank,split_part(s.v,':',1) type,split_part(s.v,':',2)::bigint project from unnest(p_sources) with ordinality s(v,o)),
 found as (
  select c.source,c.rank,c.project,w.kind,w.key,w.own,w.item from chosen c cross join lateral private.own_work(p_user,c.project) w
   where c.type='project' and exists(select 1 from public.project_members m where m.project_id=c.project and m.user_id=p_user) and private.can_read(c.project)
  union all
  select c.source,c.rank,c.project,i->>'kind',i->>'key',true,i->'item' from chosen c join private.saved_work s on s.user_id=p_user and s.project_id=c.project cross join lateral jsonb_array_elements(s.items) i where c.type='saved')
 -- The same note or article from a saved copy and the live project is one item.
 select distinct on (f.kind,f.key,case when f.kind='translation' then f.rank else f.project end) f.source,f.rank,f.project,f.kind,f.key,f.own,f.item from found f
 where f.kind=any(p_kinds) order by f.kind,f.key,case when f.kind='translation' then f.rank else f.project end,f.own desc,f.rank
$$;
create function private.check_work_choice(p_sources text[],p_kinds text[]) returns void language plpgsql immutable set search_path='' as $$ begin
 if p_sources is null or coalesce(cardinality(p_sources),0) not between 1 and 20 or array_position(p_sources,null) is not null or (select count(distinct x)<>count(*) from unnest(p_sources) x)
  or exists(select 1 from unnest(p_sources) x where x !~ '^(project|saved):[1-9][0-9]{0,17}$')
  or p_kinds is null or coalesce(cardinality(p_kinds),0) not between 1 and 3 or array_position(p_kinds,null) is not null or not p_kinds<@array['commentary','translation','article'] then
  raise exception 'Choose what to import' using errcode='22023';end if;
end $$;
-- Null when import is off, so the app shows nothing.
create function public.my_import_sources() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid;begin
 begin me:=private.work_import_user();exception when insufficient_privilege then return null;end;
 return (select coalesce(jsonb_agg(x.v order by x.saved,x.title,x.source),'[]'::jsonb) from (
  select s.source,s.title,s.saved is not null saved,jsonb_build_object('source',s.source,'title',s.title,'savedAt',s.saved,
   'commentary',count(*) filter(where w.own and w.kind='commentary'),'translation',count(*) filter(where w.own and w.kind='translation'),'article',count(*) filter(where w.own and w.kind='article'),'shared',count(*) filter(where not w.own)) v
  from (select 'project:'||p.id source,p.title,null::timestamptz saved from public.projects p join public.project_members m on m.project_id=p.id and m.user_id=me
   union all select 'saved:'||k.project_id,k.project_title,k.saved_at from private.saved_work k where k.user_id=me) s
  cross join lateral private.chosen_work(me,array[s.source],array['commentary','translation','article']) w group by s.source,s.title,s.saved) x);
end $$;
-- First source wins a verse unless I pick another. Verses worded the same are not conflicts.
create function public.preview_work_import(p_sources text[],p_kinds text[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=private.work_import_user();begin
 perform private.check_work_choice(p_sources,p_kinds);
 return (with w as materialized (select * from private.chosen_work(me,p_sources,p_kinds)),
  c as (select w.key,min((w.item->>'verse')::bigint) verse,min((w.item->>'section')::bigint) section,jsonb_agg(jsonb_build_object('source',w.source,'body',w.item->>'body') order by w.rank) options
   from w where w.kind='translation' and w.own group by w.key having count(distinct btrim(w.item->>'body'))>1),
  named as (select c.*,coalesce(b.title||' '||ch.number||':'||v.number,s.title,'Passage') label,b.sort_order bo,ch.number cn,v.number vn from c left join public.verses v on v.id=c.verse left join public.chapters ch on ch.id=v.chapter_id left join public.books b on b.id=ch.book_id left join public.sections s on s.id=c.section)
  select jsonb_build_object('commentary',(select count(*) from w where own and kind='commentary'),'translation',(select count(distinct key) from w where own and kind='translation'),'article',(select count(*) from w where own and kind='article'),
   'shared',(select count(*) from w where not own),'conflicts',(select count(*) from c),
   'choices',(select coalesce(jsonb_agg(jsonb_build_object('key',n.key,'label',n.label,'options',n.options) order by n.bo,n.cn,n.vn,n.label,n.key),'[]'::jsonb) from (select * from named order by bo,cn,vn,label,key limit 200) n)));
end $$;
create function public.create_project_from_my_work(p_slug text,p_title text,p_sources text[],p_kinds text[],p_choices jsonb,p_expected jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid:=private.work_import_user();created bigint;note record;new_id bigint;counts jsonb;
begin
 perform private.check_work_choice(p_sources,p_kinds);
 if p_choices is null or jsonb_typeof(p_choices)<>'object' or char_length(btrim(coalesce(p_title,''))) not between 1 and 200 then raise exception 'Invalid import' using errcode='22023';end if;
 create temporary table import_items(source text,rank integer,project bigint,kind text,key text,own boolean,item jsonb) on commit drop;
 insert into pg_temp.import_items select * from private.chosen_work(me,p_sources,p_kinds) w where w.own;
 if (select count(*) from pg_temp.import_items)>50000 then raise exception 'Import fewer projects at once' using errcode='54000';end if;
 select jsonb_build_object('commentary',count(*) filter(where kind='commentary'),'translation',count(distinct key) filter(where kind='translation'),'article',count(*) filter(where kind='article')) into counts from pg_temp.import_items;
 if counts is distinct from p_expected then raise exception 'Your work changed since the preview' using errcode='40001';end if;
 -- A choice must name a source that has that verse.
 if exists(select 1 from jsonb_each_text(p_choices) c where not exists(select 1 from pg_temp.import_items i where i.kind='translation' and i.key=c.key and i.source=c.value)) then raise exception 'Invalid choice' using errcode='22023';end if;
 insert into public.projects(slug,title,description,owner_id) values(p_slug,btrim(p_title),'',me) returning id into created;
 for note in select i.item,row_number() over(partition by i.item->>'verse' order by i.rank,(i.item->>'order')::integer,i.key::bigint) n from pg_temp.import_items i where i.kind='commentary' order by i.rank,i.key::bigint loop
  insert into public.commentaries(project_id,verse_id,end_verse_id,author_id,sort_order,kind,lemma,title,body,body_doc)
   values(created,(note.item->>'verse')::bigint,(note.item->>'end')::bigint,me,note.n,note.item->>'kind',note.item->>'lemma',note.item->>'title',note.item->>'body',nullif(note.item->'doc','null'::jsonb)) returning id into new_id;
  insert into public.commentary_footnotes(commentary_id,sort_order,body) select new_id,(f->>'n')::integer,f->>'body' from jsonb_array_elements(note.item->'notes') f;
 end loop;
 delete from pg_temp.import_items i where i.kind='translation' and i.source<>coalesce(p_choices->>i.key,(select o.source from pg_temp.import_items o where o.kind='translation' and o.key=i.key order by o.rank limit 1));
 insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by) select created,(item->>'verse')::bigint,item->>'body',true,me from pg_temp.import_items where kind='translation' and item ? 'verse';
 insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) select created,(i.item->>'verse')::bigint,(f->>'n')::integer,f->>'body' from pg_temp.import_items i cross join lateral jsonb_array_elements(i.item->'notes') f where i.kind='translation' and i.item ? 'verse';
 insert into private.project_section_translations(project_id,section_id,language_code,body,updated_by,revision) select created,(item->>'section')::bigint,item->>'language',item->>'body',me,1 from pg_temp.import_items where kind='translation' and item ? 'section';
 insert into public.chapter_intro_articles(project_id,scope,book_id,chapter_id,section_id,title,body,body_doc,hide_title,position,credit_author_id)
  select created,item->>'scope',(item->>'book')::bigint,(item->>'chapter')::bigint,(item->>'section')::bigint,item->>'title',item->>'body',nullif(item->'doc','null'::jsonb),(item->>'hide')::boolean,
   row_number() over(partition by item->>'scope',item->>'book',item->>'chapter',item->>'section' order by rank,(item->>'order')::integer,key::bigint),me
  from pg_temp.import_items where kind='article' order by rank,key::bigint;
 drop table pg_temp.import_items;
 return p_slug;
end $$;
create function public.delete_saved_work(p_project bigint) returns boolean language plpgsql security definer set search_path='' as $$ begin
 -- Always allowed for my own copy, even while import is off.
 delete from private.saved_work where user_id=auth.uid() and project_id=p_project;return found;
end $$;
do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='private' and p.proname in ('work_import_on','portable_doc','own_work','keep_own_work','work_import_user','chosen_work','check_work_choice'))
  or (n.nspname='public' and p.proname in ('my_import_sources','preview_work_import','create_project_from_my_work','delete_saved_work')) loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
end $$;
grant execute on function public.my_import_sources(),public.preview_work_import(text[],text[]),public.create_project_from_my_work(text,text,text[],text[],jsonb,jsonb),public.delete_saved_work(bigint) to authenticated;
commit;
