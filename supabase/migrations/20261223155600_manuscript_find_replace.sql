-- #158: dormant project/category/version-scoped manuscript replacement.
begin;
create table private.manuscript_replace_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.manuscript_replace_controls default values;
alter table private.manuscript_replace_controls enable row level security;
revoke all on private.manuscript_replace_controls from public,anon,authenticated,service_role;
create table private.manuscript_replace_batches(
 id uuid primary key default gen_random_uuid(), actor uuid not null references auth.users(id) on delete cascade,
 project_id bigint not null references public.projects(id) on delete cascade,
 work_id bigint not null references public.works(id), scope text not null, book_id bigint, edition_id bigint not null references private.project_named_translation_editions(id) on delete cascade,
 created_at timestamptz not null default now(), undone_at timestamptz, changes jsonb not null
);
alter table private.manuscript_replace_batches enable row level security;
revoke all on private.manuscript_replace_batches from public,anon,authenticated,service_role;
create function public.manuscript_replace_available() returns boolean language sql stable security definer set search_path='' as $$
 select public.named_project_translations_available() and coalesce((select enabled from private.manuscript_replace_controls where singleton),false)
 and public.has_current_legal_acceptance(auth.uid())
$$;
revoke all on function public.manuscript_replace_available() from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_available() to authenticated;
create function private.replace_scope_valid(p_project bigint,p_work bigint,p_edition bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.manuscript_replace_available() and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary')) and exists(
 select 1 from private.project_named_translation_editions e join public.project_translation_settings s on s.project_id=e.project_id
 join public.works w on w.id=e.work_id where e.project_id=p_project and e.work_id=p_work and e.id=p_edition
 and w.slug in ('tanakh','nt') and s.locked_at is not null and s.edition=e.base_edition
 and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from e.base_edition))
$$;
revoke all on function private.replace_scope_valid(bigint,bigint,bigint) from public,anon,authenticated,service_role;
create function private.replace_rows(p_project bigint,p_work bigint,p_edition bigint,p_kind text,p_book bigint default null,p_record bigint default null)
returns table(kind text,id bigint,book_id bigint,place text,book_slug text,chapter integer,verse integer,record jsonb) language sql stable security definer set search_path='' as $$
 select 'translation',t.verse_id,b.id,b.title||' '||c.number||':'||v.number,b.slug,c.number,v.number,to_jsonb(t)
 from public.project_verse_translations t join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 where private.replace_scope_valid(p_project,p_work,p_edition) and p_kind in ('all','translation') and private.has_project_permission(p_project,'edit_translation')
 and t.project_id=p_project and b.work_id=p_work and t.is_edited and (p_book is null or b.id=p_book) and (p_record is null or t.verse_id=p_record)
 union all
 select 'commentary',t.id,b.id,b.title||' '||c.number||':'||v.number,b.slug,c.number,v.number,to_jsonb(t)
 from public.commentaries t join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 where private.replace_scope_valid(p_project,p_work,p_edition) and p_kind in ('all','commentary') and private.can_edit_verse_post(p_project,t.author_id)
 and t.project_id=p_project and b.work_id=p_work and (p_book is null or b.id=p_book) and (p_record is null or t.id=p_record)
 union all
 select 'article',a.id,b.id,case when a.scope='chapter' then b.title||' '||c.number when a.scope='parashah' then s.title else b.title end,b.slug,c.number,null::integer,to_jsonb(a)
 from public.chapter_intro_articles a left join public.chapters c on c.id=a.chapter_id left join public.sections s on s.id=a.section_id
 join public.books b on b.id=coalesce(a.book_id,c.book_id) or (a.scope='parashah' and b.work_id=s.work_id and b.osis_code=split_part(s.range_start,'.',1) and b.osis_code=split_part(s.range_end,'.',1))
 where private.replace_scope_valid(p_project,p_work,p_edition) and p_kind in ('all','article') and private.can_edit(p_project)
 and a.project_id=p_project and a.scope in ('book','chapter','parashah') and b.work_id=p_work and (p_book is null or b.id=p_book) and (p_record is null or a.id=p_record)
$$;
revoke all on function private.replace_rows(bigint,bigint,bigint,text,bigint,bigint) from public,anon,authenticated,service_role;
create function public.manuscript_replace_preview(p_project bigint,p_work bigint,p_edition bigint,p_kind text,p_book bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; books jsonb; n int;
begin
 if not private.replace_scope_valid(p_project,p_work,p_edition) or p_kind not in ('all','translation','commentary','article') or (p_book is not null and not exists(select 1 from public.books where id=p_book and work_id=p_work)) then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb),count(*) into rows,n from (select * from private.replace_rows(p_project,p_work,p_edition,p_kind,p_book) order by kind,id limit 2001) r;
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title) order by b.sort_order),'[]'::jsonb) into books from public.books b where b.work_id=p_work;
 if n>2000 or octet_length(rows::text)>8000000 then return jsonb_build_object('truncated',true,'books',books,'rows','[]'::jsonb);end if;
 return jsonb_build_object('truncated',false,'books',books,'rows',rows);
end $$;
revoke all on function public.manuscript_replace_preview(bigint,bigint,bigint,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_preview(bigint,bigint,bigint,text,bigint) to authenticated;
create function private.replace_commentary_text(p_node jsonb) returns text language plpgsql immutable set search_path='' as $$
declare k text:=p_node->>'type'; result text;
begin
 if k='text' then if coalesce(p_node->>'text','')='' then raise exception 'Empty formatted span' using errcode='22023';end if;return p_node->>'text';end if;
 if k='articleReference' then return coalesce(p_node->'attrs'->>'label','');end if;
 select coalesce(string_agg(private.replace_commentary_text(x),case when k='paragraph' then '' else chr(10) end order by ord),'') into result from jsonb_array_elements(coalesce(p_node->'content','[]'::jsonb)) with ordinality a(x,ord);
 return case when k='listItem' then '- '||result else result end;
end $$;
revoke all on function private.replace_commentary_text(jsonb) from public,anon,authenticated,service_role;
-- A structured text node may change only its text, not marks, references,
-- anchors, list order, or any other metadata. Preserve all protected lexemes.
create function private.replace_protected(p_text text) returns text[] language sql immutable set search_path='' as $$
 select coalesce(array_agg(m[1]),'{}'::text[]) from regexp_matches(coalesce(p_text,''),'(\{\{[^{}]*\}\}|(?:https?://|mailto:|www\.)[^[:space:]<>]+|\[[^]]*\]\([^)]*\))','gi') m
$$;
revoke all on function private.replace_protected(text) from public,anon,authenticated,service_role;
create function private.replace_doc_shape(p_node jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb:=p_node; children jsonb;
begin
 if p_node is null or p_node='null'::jsonb then return p_node;end if;
 if p_node->>'type'='text' then return (p_node-'text')||jsonb_build_object('protected',private.replace_protected(p_node->>'text'));end if;
 if jsonb_typeof(p_node->'content')='array' then select coalesce(jsonb_agg(private.replace_doc_shape(x) order by ord),'[]'::jsonb) into children from jsonb_array_elements(p_node->'content') with ordinality as q(x,ord);result:=jsonb_set(result,'{content}',children);end if;
 return result;
end $$;
revoke all on function private.replace_doc_shape(jsonb) from public,anon,authenticated,service_role;
create function private.replace_write_row(p_project bigint,p_work bigint,p_edition bigint,p_kind text,p_id bigint,p_before jsonb,p_after jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_row jsonb; result jsonb; fields text[]; key text;
begin
 if not private.replace_scope_valid(p_project,p_work,p_edition) then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 if p_kind='translation' then perform 1 from public.project_verse_translations where project_id=p_project and verse_id=p_id for update;fields:=array['body'];
 elsif p_kind='commentary' then perform 1 from public.commentaries where project_id=p_project and id=p_id for update;fields:=array['body','title','lemma','body_doc'];
 elsif p_kind='article' then perform 1 from public.chapter_intro_articles where project_id=p_project and id=p_id for update;fields:=array['body','title','body_doc'];
 else raise exception 'Invalid replacement kind' using errcode='22023';end if;
 select r.record into old_row from private.replace_rows(p_project,p_work,p_edition,p_kind,null,p_id) r;
 if old_row is null or old_row is distinct from p_before then raise exception 'A manuscript record changed or is unavailable. Preview again.' using errcode='40001';end if;
 if jsonb_typeof(p_after) is distinct from 'object' or (p_after-fields) is distinct from (p_before-fields) or p_after=p_before then raise exception 'Invalid replacement fields' using errcode='22023';end if;
 foreach key in array fields loop
  if key='body_doc' then
   if private.replace_doc_shape(p_before->key) is distinct from private.replace_doc_shape(p_after->key) then raise exception 'Document structure changed' using errcode='22023';end if;
  elsif private.replace_protected(p_before->>key) is distinct from private.replace_protected(p_after->>key) then raise exception 'Protected anchors changed' using errcode='22023';end if;
 end loop;
 if coalesce(char_length(btrim(p_after->>'body')),0) not between 1 and (case when p_kind='article' then 150000 else 20000 end) or char_length(coalesce(p_after->>'title',''))>200 or char_length(coalesce(p_after->>'lemma',''))>200 or (p_kind='commentary' and octet_length(coalesce((p_after->'body_doc')::text,''))>150000) then raise exception 'Replacement exceeds manuscript limits' using errcode='22023';end if;
 if p_after->'body_doc' is not null and p_after->'body_doc'<>'null'::jsonb then
  if p_kind='commentary' and private.article_text_trim(private.replace_commentary_text(p_after->'body_doc')) is distinct from p_after->>'body' then raise exception 'Commentary text and document differ' using errcode='22023';end if;
  if p_kind='article' and private.article_text_trim(private.article_doc_text(p_after->'body_doc','',0)) is distinct from p_after->>'body' then raise exception 'Article text and document differ' using errcode='22023';end if;
 end if;
 if p_kind='translation' then update public.project_verse_translations set body=p_after->>'body',updated_at=clock_timestamp() where project_id=p_project and verse_id=p_id returning to_jsonb(project_verse_translations) into result;
 elsif p_kind='commentary' then update public.commentaries set body=p_after->>'body',title=p_after->>'title',lemma=p_after->>'lemma',body_doc=nullif(p_after->'body_doc','null'::jsonb) where project_id=p_project and id=p_id returning to_jsonb(commentaries) into result;
 else update public.chapter_intro_articles set body=p_after->>'body',title=p_after->>'title',body_doc=nullif(p_after->'body_doc','null'::jsonb) where project_id=p_project and id=p_id returning to_jsonb(chapter_intro_articles) into result;end if;
 if result is null then raise exception 'Replacement did not complete' using errcode='40001';end if;
 return result;
end $$;
revoke all on function private.replace_write_row(bigint,bigint,bigint,text,bigint,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.manuscript_replace_commit(p_project bigint,p_work bigint,p_edition bigint,p_kind text,p_book bigint,p_changes jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare item jsonb; result jsonb; audit jsonb:='[]'::jsonb; answer uuid; n int;
begin
 if not private.replace_scope_valid(p_project,p_work,p_edition) then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 if p_kind not in ('all','translation','commentary','article') or p_kind is null or (p_book is not null and not exists(select 1 from public.books where id=p_book and work_id=p_work)) then raise exception 'Invalid replacement scope' using errcode='22023';end if;
 if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 500 or octet_length(p_changes::text)>8000000 then raise exception 'Invalid replacement batch' using errcode='22023';end if;
 select count(distinct (x->>'kind',x->>'id')) into n from jsonb_array_elements(p_changes) x;
 if n<>jsonb_array_length(p_changes) then raise exception 'Duplicate replacement record' using errcode='22023';end if;
 perform 1 from private.project_named_translation_editions where id=p_edition and project_id=p_project and work_id=p_work for update;
 for item in select x from jsonb_array_elements(p_changes) x order by x->>'kind',(x->>'id')::bigint loop
  if (p_kind<>'all' and item->>'kind'<>p_kind) or not exists(select 1 from private.replace_rows(p_project,p_work,p_edition,item->>'kind',p_book,(item->>'id')::bigint)) then raise exception 'Replacement record outside scope' using errcode='40001';end if;
  result:=private.replace_write_row(p_project,p_work,p_edition,item->>'kind',(item->>'id')::bigint,item->'before',item->'after');
  audit:=audit||jsonb_build_array(jsonb_build_object('kind',item->>'kind','id',item->'id','before',item->'before','after',result));
 end loop;
 insert into private.manuscript_replace_batches(actor,project_id,work_id,edition_id,scope,book_id,changes) values(auth.uid(),p_project,p_work,p_edition,p_kind,p_book,audit) returning id into answer;
 return answer;
end $$;
revoke all on function public.manuscript_replace_commit(bigint,bigint,bigint,text,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_commit(bigint,bigint,bigint,text,bigint,jsonb) to authenticated;
create function public.manuscript_replace_undo(p_project bigint,p_work bigint,p_edition bigint,p_batch uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare batch private.manuscript_replace_batches; item jsonb; desired jsonb; fields text[];
begin
 if not private.replace_scope_valid(p_project,p_work,p_edition) then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 select * into batch from private.manuscript_replace_batches where id=p_batch and actor=auth.uid() and project_id=p_project and work_id=p_work and edition_id=p_edition and undone_at is null for update;
 if not found then raise exception 'Undo unavailable' using errcode='42501';end if;
 perform 1 from private.project_named_translation_editions where id=p_edition and project_id=p_project and work_id=p_work for update;
 for item in select x from jsonb_array_elements(batch.changes) x order by x->>'kind',(x->>'id')::bigint loop
  fields:=case item->>'kind' when 'translation' then array['body'] when 'commentary' then array['body','title','lemma','body_doc'] else array['body','title','body_doc'] end;
  select ((item->'after')-fields)||coalesce(jsonb_object_agg(k,item->'before'->k),'{}'::jsonb) into desired from unnest(fields) k;
  perform private.replace_write_row(p_project,p_work,p_edition,item->>'kind',(item->>'id')::bigint,item->'after',desired);
 end loop;
 update private.manuscript_replace_batches set undone_at=now() where id=p_batch;
 return true;
end $$;
revoke all on function public.manuscript_replace_undo(bigint,bigint,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_undo(bigint,bigint,bigint,uuid) to authenticated;
create function public.manuscript_replace_recent(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('batch',id,'workId',work_id,'editionId',edition_id,'records',jsonb_array_length(changes)) from private.manuscript_replace_batches
 where actor=auth.uid() and project_id=p_project and undone_at is null and private.replace_scope_valid(p_project,work_id,edition_id)
 order by created_at desc,id desc limit 1
$$;
revoke all on function public.manuscript_replace_recent(bigint) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_recent(bigint) to authenticated;
commit;
