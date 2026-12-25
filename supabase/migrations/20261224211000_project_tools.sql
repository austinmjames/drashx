-- Project tools (#153, #156, #157, #159, #160, #166, #184, #187, #188, #199, #201).
-- Off by default. Nothing is stored and no edit is slowed until an owner of the database enables it.
begin;
create table private.project_tool_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_tool_controls default values;

-- Sources, outline, glossary, style guide, layout templates and word alignments. One JSON body per item,
-- replaced whole and guarded by a revision, so two editors never overwrite each other silently.
create table private.project_documents(
 project_id bigint not null references public.projects(id) on delete cascade,
 kind text not null check(kind in ('sources','outline','glossary','style_guide','layouts','alignment')),
 item_key text not null default '' check((kind='alignment')=(item_key<>'') and char_length(item_key)<=40),
 body jsonb not null check(jsonb_typeof(body)='array'),
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 primary key(project_id,kind,item_key));
create table private.project_chapter_reviews(
 project_id bigint not null references public.projects(id) on delete cascade,
 chapter_id bigint not null references public.chapters(id) on delete cascade,
 state text not null check(state in ('draft','in_review','changes_requested','approved')),
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 primary key(project_id,chapter_id));
create index project_chapter_reviews_chapter on private.project_chapter_reviews(chapter_id);
-- Editions are records of what was released. They are added, never changed.
create table private.project_editions(
 project_id bigint not null references public.projects(id) on delete cascade,
 number integer not null check(number between 1 and 9999),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 created_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null,
 primary key(project_id,number));
-- Earlier wording, kept when a saved entry is edited. Deleting an entry deletes its history.
create table private.project_revisions(
 id bigint generated always as identity primary key,
 project_id bigint not null references public.projects(id) on delete cascade,
 kind text not null check(kind in ('commentary','translation','article')),
 entity_id bigint not null,
 content jsonb not null,
 replaced_at timestamptz not null default now(),
 replaced_by uuid references auth.users(id) on delete set null);
create index project_revisions_recent on private.project_revisions(project_id,id desc);
create index project_revisions_entity on private.project_revisions(project_id,kind,entity_id,id desc);

do $$ declare t text; begin
 foreach t in array array['project_tool_controls','project_documents','project_chapter_reviews','project_editions','project_revisions'] loop
  execute format('alter table private.%I enable row level security',t);
  execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function private.project_tools_on() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.project_tool_controls where singleton),false)
$$;
create function public.project_tools_available(p_project bigint) returns boolean language sql stable security definer set search_path='' as $$
 select private.project_tools_on() and auth.uid() is not null and public.has_current_legal_acceptance(auth.uid()) and coalesce(private.can_read(p_project),false)
$$;
create function private.can_approve_project(p_project bigint) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(private.effective_project_access(p_project) in ('owner','admin'),false)
$$;

create function public.read_project_document(p_project bigint,p_kind text,p_key text default '') returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then jsonb_build_object(
  'canEdit',private.can_edit(p_project),
  'revision',coalesce(d.revision,0),'body',coalesce(d.body,'[]'::jsonb)) end
 from (select 1) one left join private.project_documents d on d.project_id=p_project and d.kind=p_kind and d.item_key=coalesce(p_key,'')
$$;
create function public.save_project_document(p_project bigint,p_kind text,p_key text,p_revision integer,p_body jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare saved integer;
begin
 if not public.project_tools_available(p_project) or not private.can_edit(p_project) then raise exception 'Project tools unavailable' using errcode='42501';end if;
 if p_kind is null or p_kind not in ('sources','outline','glossary','style_guide','layouts','alignment') or p_revision is null or p_revision<0
  or jsonb_typeof(p_body) is distinct from 'array' or jsonb_array_length(p_body)>5000 or octet_length(p_body::text)>600000
  or exists(select 1 from jsonb_array_elements(p_body) e where jsonb_typeof(e)<>'object')
  or (p_kind='alignment' and not exists(select 1 from public.verses v where v.osis_id=p_key)) then
  raise exception 'Invalid project document' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:tools:'||p_project,0));
 if p_kind='alignment' and p_revision=0 and (select count(*) from private.project_documents d where d.project_id=p_project and d.kind='alignment')>=5000 then
  raise exception 'Alignment limit reached' using errcode='22023';
 end if;
 if p_revision=0 then
  insert into private.project_documents(project_id,kind,item_key,body,updated_by) values(p_project,p_kind,coalesce(p_key,''),p_body,auth.uid())
   on conflict do nothing returning revision into saved;
 else
  update private.project_documents d set body=p_body,revision=d.revision+1,updated_at=now(),updated_by=auth.uid()
   where d.project_id=p_project and d.kind=p_kind and d.item_key=coalesce(p_key,'') and d.revision=p_revision returning d.revision into saved;
 end if;
 if saved is null then raise exception 'Project document changed' using errcode='40001';end if;
 return saved;
end $$;

create function public.list_chapter_reviews(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then jsonb_build_object(
  'canEdit',private.can_edit(p_project),'canApprove',private.can_approve_project(p_project),
  'reviews',coalesce((select jsonb_agg(jsonb_build_object('chapterId',r.chapter_id,'state',r.state,'revision',r.revision,'updatedAt',r.updated_at,'updatedBy',r.updated_by))
   from private.project_chapter_reviews r where r.project_id=p_project),'[]'::jsonb)) end
$$;
-- Same rules as lib/review-transitions.ts: capability first, then revision, then state.
create function public.transition_chapter_review(p_project bigint,p_chapter bigint,p_action text,p_revision integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r private.project_chapter_reviews%rowtype; starts text; ends text; needs text;
begin
 if not public.project_tools_available(p_project) then raise exception 'Project tools unavailable' using errcode='42501';end if;
 select x.starts,x.ends,x.needs into starts,ends,needs from (values
  ('submit','draft','in_review','edit'),('withdraw','in_review','draft','edit'),('resubmit','changes_requested','in_review','edit'),
  ('approve','in_review','approved','approve'),('request-changes','in_review','changes_requested','approve'),('reopen','approved','draft','approve')
 ) x(action,starts,ends,needs) where x.action=p_action;
 if starts is null or p_revision is null or not exists(select 1 from public.chapters c where c.id=p_chapter) then raise exception 'Invalid review action' using errcode='22023';end if;
 if (needs='edit' and not private.can_edit(p_project)) or (needs='approve' and not private.can_approve_project(p_project)) then
  raise exception 'Review action not allowed' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:review:'||p_project||':'||p_chapter,0));
 select * into r from private.project_chapter_reviews v where v.project_id=p_project and v.chapter_id=p_chapter for update;
 if coalesce(r.revision,0)<>p_revision then raise exception 'Review changed' using errcode='40001';end if;
 if coalesce(r.state,'draft')<>starts then raise exception 'Review action does not apply' using errcode='22023';end if;
 insert into private.project_chapter_reviews(project_id,chapter_id,state,updated_by) values(p_project,p_chapter,ends,auth.uid())
  on conflict(project_id,chapter_id) do update set state=excluded.state,revision=private.project_chapter_reviews.revision+1,updated_at=now(),updated_by=excluded.updated_by
  returning * into r;
 return jsonb_build_object('chapterId',r.chapter_id,'state',r.state,'revision',r.revision,'updatedAt',r.updated_at,'updatedBy',r.updated_by);
end $$;

create function public.list_project_editions(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then coalesce((select jsonb_agg(jsonb_build_object('number',e.number,'snapshot',e.snapshot,'createdAt',e.created_at) order by e.number desc)
  from private.project_editions e where e.project_id=p_project),'[]'::jsonb) end
$$;
create function public.record_project_edition(p_project bigint,p_number integer,p_snapshot jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare latest integer;
begin
 if not public.project_tools_available(p_project) or not private.can_approve_project(p_project) then raise exception 'Editions unavailable' using errcode='42501';end if;
 if jsonb_typeof(p_snapshot) is distinct from 'object' or octet_length(p_snapshot::text)>200000 then raise exception 'Invalid edition' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:editions:'||p_project,0));
 select coalesce(max(number),0) into latest from private.project_editions where project_id=p_project;
 if p_number is distinct from latest+1 then raise exception 'Edition number changed' using errcode='40001';end if;
 insert into private.project_editions(project_id,number,snapshot,created_by) values(p_project,p_number,p_snapshot,auth.uid());
 return p_number;
end $$;

-- History. Runs only when enabled. Quick successive saves by one person count as one change.
create function private.project_entry_content(p_kind text,p_row jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 select case p_kind
  when 'translation' then jsonb_build_object('body',p_row->'body','edition',p_row->'base_edition','notes',(select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb)
   from public.project_verse_translation_footnotes n where n.project_id=(p_row->>'project_id')::bigint and n.verse_id=(p_row->>'verse_id')::bigint))
  when 'commentary' then jsonb_build_object('title',p_row->'title','body',p_row->'body','document',p_row->'body_doc','style',p_row->'kind','end',p_row->'end_verse_id','notes',(select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb)
   from public.commentary_footnotes n where n.commentary_id=(p_row->>'id')::bigint))
  else jsonb_build_object('title',p_row->'title','body',p_row->'body','document',p_row->'body_doc') end
$$;
create function private.add_project_revision(p_project bigint,p_kind text,p_entity bigint,p_content jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 insert into private.project_revisions(project_id,kind,entity_id,content,replaced_by) values(p_project,p_kind,p_entity,p_content,auth.uid());
 -- Articles can be long, so fewer of their versions are kept.
 delete from private.project_revisions r where r.project_id=p_project and r.kind=p_kind and r.entity_id=p_entity
  and r.id not in (select x.id from private.project_revisions x where x.project_id=p_project and x.kind=p_kind and x.entity_id=p_entity order by x.id desc limit case when p_kind='article' then 10 else 20 end);
end $$;
create function private.keep_project_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare entry_kind text:=tg_argv[0]; prior jsonb:=to_jsonb(old); entity bigint; kept jsonb; latest private.project_revisions%rowtype;
begin
 if not private.project_tools_on() or (entry_kind='translation' and not (prior->>'is_edited')::boolean) then return null;end if;
 entity:=case when entry_kind='translation' then (prior->>'verse_id')::bigint else (prior->>'id')::bigint end;
 kept:=private.project_entry_content(entry_kind,prior);
 select * into latest from private.project_revisions r where r.project_id=old.project_id and r.kind=entry_kind and r.entity_id=entity order by r.id desc limit 1;
 if latest.id is not null and (latest.content=kept or (latest.replaced_by is not distinct from auth.uid() and latest.replaced_at>now()-interval '10 minutes')) then return null;end if;
 perform private.add_project_revision(old.project_id,entry_kind,entity,kept);
 return null;
end $$;
create function private.drop_project_revisions() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.project_revisions r where r.project_id=old.project_id and r.kind=tg_argv[0]
  and r.entity_id=case when tg_argv[0]='translation' then (to_jsonb(old)->>'verse_id')::bigint else (to_jsonb(old)->>'id')::bigint end;
 return null;
end $$;
create trigger keep_commentary_revision after update of title,body,body_doc,kind,end_verse_id on public.commentaries for each row
 when (old.title is distinct from new.title or old.body is distinct from new.body or old.body_doc is distinct from new.body_doc) execute function private.keep_project_revision('commentary');
create trigger keep_article_revision after update of title,body,body_doc on public.chapter_intro_articles for each row
 when (old.title is distinct from new.title or old.body is distinct from new.body or old.body_doc is distinct from new.body_doc) execute function private.keep_project_revision('article');
create trigger keep_translation_revision after update of body on public.project_verse_translations for each row
 when (old.body is distinct from new.body) execute function private.keep_project_revision('translation');
create trigger drop_commentary_revisions after delete on public.commentaries for each row execute function private.drop_project_revisions('commentary');
create trigger drop_article_revisions after delete on public.chapter_intro_articles for each row execute function private.drop_project_revisions('article');
create trigger drop_translation_revisions after delete on public.project_verse_translations for each row execute function private.drop_project_revisions('translation');

-- Editors only: earlier drafts are working material, not something shared with viewers.
create function public.list_project_revisions(p_project bigint,p_before bigint default null,p_kind text default null,p_entity bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) and private.can_edit(p_project) then coalesce((select jsonb_agg(x.item order by x.id desc) from (
  select r.id,jsonb_build_object('id',r.id,'kind',r.kind,'entityId',r.entity_id,'before',r.content->>'body','title',coalesce(a.title,c.title,''),
   'after',coalesce(c.body,a.body,t.body,''),'replacedAt',r.replaced_at,'replacedBy',r.replaced_by,'reference',case when v.id is not null then
    jsonb_build_object('slug',b.slug,'title',b.title,'chapter',ch.number,'verse',v.number||v.suffix) end) item
  from private.project_revisions r
  left join public.commentaries c on r.kind='commentary' and c.id=r.entity_id
  left join public.chapter_intro_articles a on r.kind='article' and a.id=r.entity_id
  left join public.project_verse_translations t on r.kind='translation' and t.project_id=r.project_id and t.verse_id=r.entity_id
  left join public.verses v on v.id=case when r.kind='translation' then r.entity_id else c.verse_id end
  left join public.chapters ch on ch.id=v.chapter_id left join public.books b on b.id=ch.book_id
  where r.project_id=p_project and (p_before is null or r.id<p_before) and (p_kind is null or r.kind=p_kind) and (p_entity is null or r.entity_id=p_entity)
  order by r.id desc limit 30) x),'[]'::jsonb) end
$$;
create function public.read_project_revision(p_project bigint,p_revision bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('kind',r.kind,'entityId',r.entity_id,'content',r.content) from private.project_revisions r
 where r.project_id=p_project and r.id=p_revision and public.project_tools_available(p_project) and private.can_edit(p_project)
$$;
-- Called just before a restore, so the wording being replaced is always kept, however recent.
create function public.keep_current_wording(p_project bigint,p_kind text,p_entity bigint) returns boolean language plpgsql security definer set search_path='' as $$
declare prior jsonb;
begin
 if not public.project_tools_available(p_project) or not private.can_edit(p_project) then raise exception 'Project tools unavailable' using errcode='42501';end if;
 select case p_kind
  when 'commentary' then (select to_jsonb(c) from public.commentaries c where c.id=p_entity and c.project_id=p_project)
  when 'article' then (select to_jsonb(a) from public.chapter_intro_articles a where a.id=p_entity and a.project_id=p_project)
  when 'translation' then (select to_jsonb(t) from public.project_verse_translations t where t.verse_id=p_entity and t.project_id=p_project) end into prior;
 if prior is null then return false;end if;
 perform private.add_project_revision(p_project,p_kind,p_entity,private.project_entry_content(p_kind,prior));
 return true;
end $$;
create function public.list_project_alignments(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then coalesce((select jsonb_agg(jsonb_build_object('key',d.item_key,'body',d.body) order by d.item_key)
  from private.project_documents d where d.project_id=p_project and d.kind='alignment' and jsonb_array_length(d.body)>0),'[]'::jsonb) end
$$;

do $$ declare f text; begin
 foreach f in array array['private.project_tools_on()','private.can_approve_project(bigint)','private.project_entry_content(text,jsonb)','private.add_project_revision(bigint,text,bigint,jsonb)','private.keep_project_revision()','private.drop_project_revisions()'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
 foreach f in array array['public.project_tools_available(bigint)','public.read_project_document(bigint,text,text)','public.save_project_document(bigint,text,text,integer,jsonb)',
  'public.list_chapter_reviews(bigint)','public.transition_chapter_review(bigint,bigint,text,integer)','public.list_project_editions(bigint)','public.record_project_edition(bigint,integer,jsonb)',
  'public.list_project_revisions(bigint,bigint,text,bigint)','public.read_project_revision(bigint,bigint)','public.keep_current_wording(bigint,text,bigint)','public.list_project_alignments(bigint)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
commit;
