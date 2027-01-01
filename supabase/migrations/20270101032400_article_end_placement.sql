-- #220: an article can sit at the beginning or the end of its project, book, chapter or portion. Every saved article stays
-- at the beginning. Empty means the beginning too, so a backup made before this column still restores.
begin;
set local lock_timeout='2s';
alter table public.chapter_intro_articles add column at_end boolean default false;
grant insert(at_end),update(at_end) on public.chapter_intro_articles to authenticated;

-- Up and down stay within the beginning or the end.
create or replace function public.move_intro_article(p_id bigint, p_step integer default null, p_target bigint default null)
returns void language plpgsql security invoker set search_path='' as $$
declare src public.chapter_intro_articles; ids bigint[]; from_at integer; to_at integer; id_set bigint[];
begin
 select * into src from public.chapter_intro_articles where id=p_id;
 if not found or not coalesce(private.can_edit(src.project_id),false) then
   raise exception 'Introduction move denied' using errcode='42501';
 end if;
 if p_target is null and (p_step is null or p_step not in (-1,1)) then raise exception 'Invalid move'; end if;
 perform pg_advisory_xact_lock(hashtextextended(concat_ws(':','introduction-order',src.project_id,src.scope,src.book_id,src.chapter_id,src.section_id),0));
 select array_agg(a.id order by a.position,a.id) into ids from public.chapter_intro_articles a
 where a.project_id=src.project_id and a.scope=src.scope and a.book_id is not distinct from src.book_id
 and a.chapter_id is not distinct from src.chapter_id and a.section_id is not distinct from src.section_id
 and coalesce(a.at_end,false)=coalesce(src.at_end,false);
 from_at := array_position(ids,p_id);
 to_at := case when p_target is not null then array_position(ids,p_target) else from_at+p_step end;
 if from_at is null or to_at is null or to_at < 1 or to_at > cardinality(ids) or from_at=to_at then return; end if;
 id_set:=array_remove(ids,p_id);
 id_set:=coalesce(id_set[1:to_at-1],'{}'::bigint[]) || array[p_id] || coalesce(id_set[to_at:cardinality(id_set)],'{}'::bigint[]);
 update public.chapter_intro_articles a set position=(o.ordinality-1)::integer
 from unnest(id_set) with ordinality as o(id,ordinality) where a.id=o.id and a.position<>(o.ordinality-1);
end $$;

-- The article goes last in its new group.
create function public.place_intro_article(p_id bigint,p_at_end boolean) returns boolean
language plpgsql security invoker set search_path='' as $$
declare src public.chapter_intro_articles;
begin
 select * into src from public.chapter_intro_articles where id=p_id;
 if not found or p_at_end is null or not coalesce(private.can_edit(src.project_id),false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(concat_ws(':','introduction-order',src.project_id,src.scope,src.book_id,src.chapter_id,src.section_id),0));
 update public.chapter_intro_articles t set at_end=p_at_end,position=(select coalesce(max(a.position),-1)+1 from public.chapter_intro_articles a
  where a.project_id=src.project_id and a.scope=src.scope and a.book_id is not distinct from src.book_id and a.chapter_id is not distinct from src.chapter_id
  and a.section_id is not distinct from src.section_id and coalesce(a.at_end,false)=p_at_end)
 where t.id=p_id and coalesce(t.at_end,false)<>p_at_end and (t.scope,t.book_id,t.chapter_id,t.section_id) is not distinct from (src.scope,src.book_id,src.chapter_id,src.section_id);
 return exists(select 1 from public.chapter_intro_articles where id=p_id and coalesce(at_end,false)=p_at_end);
end $$;
revoke all on function public.place_intro_article(bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.place_intro_article(bigint,boolean) to authenticated;

-- Starting a project from my own work carries it.
create or replace function private.own_work(p_user uuid,p_project bigint) returns table(kind text,key text,own boolean,item jsonb)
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
  jsonb_build_object('scope',a.scope,'book',a.book_id,'chapter',a.chapter_id,'section',a.section_id,'title',a.title,'body',a.body,'doc',private.portable_doc(a.body_doc),'hide',a.hide_title,'at_end',a.at_end,'order',a.position)
 from public.chapter_intro_articles a where a.project_id=p_project and a.credit_author_id=p_user
$$;
create or replace function public.create_project_from_my_work(p_slug text,p_title text,p_sources text[],p_kinds text[],p_choices jsonb,p_expected jsonb) returns text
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
 insert into public.chapter_intro_articles(project_id,scope,book_id,chapter_id,section_id,title,body,body_doc,hide_title,at_end,position,credit_author_id)
  select created,item->>'scope',(item->>'book')::bigint,(item->>'chapter')::bigint,(item->>'section')::bigint,item->>'title',item->>'body',nullif(item->'doc','null'::jsonb),(item->>'hide')::boolean,(item->>'at_end')::boolean,
   row_number() over(partition by item->>'scope',item->>'book',item->>'chapter',item->>'section' order by rank,(item->>'order')::integer,key::bigint),me
  from pg_temp.import_items where kind='article' order by rank,key::bigint;
 drop table pg_temp.import_items;
 return p_slug;
end $$;

-- Project backups carry it.
create or replace function private.project_backup_spec()
returns table(seq integer, schema_name text, relation_name text, fields text, id_mode text, condition text)
language sql immutable set search_path='' as $$ values
  (1,'public','project_books','book_id','',''),
  (2,'public','project_translation_settings','edition,locked_at','',''),
  (3,'public','project_verse_numbering','numbering','',''),
  (4,'public','project_browse_traditions','tradition','',''),
  (5,'public','project_badges','shape,fill,symbol,ink,letter,icon_config','',''),
  (6,'public','project_icons','shape,frame,accent,fill,symbol,letter','',''),
  (7,'public','project_verse_translations','verse_id,body,base_translation_id,updated_by,updated_at,is_edited,base_edition','','is_edited'),
  (8,'public','project_verse_translation_footnotes','verse_id,sort_order,body','',''),
  (9,'public','book_introductions','book_id,title,body,updated_by,updated_at,body_doc','',''),
  (10,'public','chapter_introductions','chapter_id,body,updated_by,updated_at,body_doc','',''),
  (11,'public','project_introductions','body,body_doc','',''),
  (12,'public','parashah_introductions','section_id,body,body_doc','',''),
  (13,'public','commentaries','verse_id,author_id,sort_order,kind,lemma,title,body,created_at,updated_at,body_doc,end_verse_id','id',''),
  (14,'public','commentary_footnotes','commentary_id,sort_order,body','child',''),
  (15,'public','chapter_intro_articles','scope,book_id,chapter_id,section_id,title,body,body_doc,position,hide_title,at_end,credit_author_id,created_at,updated_at','id',''),
  (16,'public','articles','author_id,title,sort_order,body,created_at,updated_at','id',''),
  (17,'public','article_footnotes','article_id,sort_order,body','child',''),
  (18,'private','project_section_starts','section_id','',''),
  (19,'private','project_section_translations','section_id,language_code,body,updated_by,revision,updated_at','',''),
  (20,'private','project_documents','kind,item_key,body,revision,updated_at,updated_by','',''),
  (21,'private','project_maps','title,document,revision,updated_at','id',''),
  (22,'private','project_timelines','title,events,revision,updated_at','id',''),
  (23,'private','project_languages','tag,created_at,created_by','',''),
  (24,'private','project_language_verses','tag,verse_id,body,revision,updated_at,updated_by','',''),
  (25,'private','project_back_translations','tag,verse_id,body,source,revision,updated_at,updated_by','',''),
  (26,'private','project_named_translation_editions','work_id,display_name,base_edition,revision,updated_at,abbreviation,edition_year','id',''),
  (27,'private','project_translation_families','display_name,revision','id',''),
  (28,'private','project_translation_family_members','edition_id,family_id','mapped','')
$$;
commit;
