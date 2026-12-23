-- Opt-in atomic append/create only. No existing writing is replaced.
begin;
alter table private.project_import_controls add column commit_enabled boolean not null default false;
create table private.project_import_batches(
 id uuid primary key default gen_random_uuid(),
 project_id bigint not null references public.projects(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 request_id uuid not null,
 file_hash text not null check(file_hash ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('commentary','translation')),
 numbering text not null check(numbering in ('hebrew','english')),
 created_at timestamptz not null default now(),
 undone_at timestamptz,
 unique(project_id,actor_id,request_id)
);
create table private.project_import_batch_rows(
 batch_id uuid not null references private.project_import_batches(id) on delete cascade,
 verse_id bigint not null references public.verses(id) on delete restrict,
 -- Do not FK authored rows: deletions must remain detectable, not erase history.
 commentary_id bigint,
 source_id text,
 revision timestamptz not null,
 row_hash text not null check(row_hash ~ '^[a-f0-9]{64}$'),
 id bigint generated always as identity primary key
);
-- Multiple comments on the same verse in a transaction share timestamps.
create unique index project_import_batch_commentary_unique on private.project_import_batch_rows(batch_id,commentary_id) where commentary_id is not null;
create unique index project_import_batch_translation_unique on private.project_import_batch_rows(batch_id,verse_id) where commentary_id is null;
alter table private.project_import_batches enable row level security;
alter table private.project_import_batch_rows enable row level security;
revoke all on private.project_import_batches,private.project_import_batch_rows from public,anon,authenticated,service_role;

create function private.project_import_commit_allowed(p_project bigint,p_kind text) returns boolean
language sql stable security definer set search_path='' as $$
 select private.project_import_allowed(p_project,p_kind) and coalesce((select commit_enabled from private.project_import_controls where singleton),false)
$$;
revoke all on function private.project_import_commit_allowed(bigint,text) from public,anon,authenticated,service_role;
create function public.project_import_commit_available(p_project bigint,p_kind text) returns boolean
language sql stable security definer set search_path='' as $$select private.project_import_commit_allowed(p_project,p_kind)$$;
revoke all on function public.project_import_commit_available(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.project_import_commit_available(bigint,text) to authenticated;

create function private.project_import_receipt_json(p_batch uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('batchId',b.id,'count',(select count(*) from private.project_import_batch_rows r where r.batch_id=b.id),'undone',b.undone_at is not null,'undoAvailable',b.undone_at is null and private.project_import_commit_allowed(b.project_id,b.kind) and (b.kind='translation' or private.has_project_permission(b.project_id,'delete_commentary')))
 from private.project_import_batches b where b.id=p_batch
$$;
revoke all on function private.project_import_receipt_json(uuid) from public,anon,authenticated,service_role;
create function public.project_import_receipt(p_project bigint,p_request uuid,p_hash text,p_kind text,p_numbering text) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.project_import_receipt_json(b.id) from private.project_import_batches b
 where b.project_id=p_project and b.actor_id=auth.uid() and b.request_id=p_request
 and b.file_hash=p_hash and b.kind=p_kind and b.numbering=p_numbering and private.project_import_allowed(p_project,p_kind)
$$;
revoke all on function public.project_import_receipt(bigint,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.project_import_receipt(bigint,uuid,text,text,text) to authenticated;

create function public.project_import_recent_receipt(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.project_import_receipt_json(b.id) from private.project_import_batches b
 where b.project_id=p_project and b.actor_id=auth.uid() and b.undone_at is null
 and private.project_import_allowed(p_project,b.kind)
 order by b.created_at desc,b.id desc limit 1
$$;
revoke all on function public.project_import_recent_receipt(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_import_recent_receipt(bigint) to authenticated;

create function public.project_import_commit(p_project bigint,p_request uuid,p_hash text,p_kind text,p_numbering text,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); batch uuid; prior private.project_import_batches%rowtype;
 r record; v bigint; doc jsonb; edition text; changed timestamptz; source_hash text; state_hash text; inserted bigint;
begin
 if not coalesce(private.project_import_commit_allowed(p_project,p_kind),false) or p_request is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_numbering not in ('hebrew','english') then
  raise exception 'Import unavailable' using errcode='42501'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 or octet_length(p_rows::text)>8388608 then
  raise exception 'Invalid import rows' using errcode='22023'; end if;
 -- Serialize batches and retries, then use the normal studio verse lock for notes.
 perform pg_advisory_xact_lock(hashtextextended('drashx:import:'||p_project,0));
 select * into prior from private.project_import_batches b where b.project_id=p_project and b.actor_id=actor and b.request_id=p_request;
 if found then
  if prior.file_hash<>p_hash or prior.kind<>p_kind or prior.numbering<>p_numbering then raise exception 'Request ID already used' using errcode='40001'; end if;
  return private.project_import_receipt_json(prior.id);
 end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where jsonb_typeof(x) is distinct from 'object') then raise exception 'Invalid import rows' using errcode='22023';end if;
 if exists(select 1 from jsonb_to_recordset(p_rows) x(verse_id bigint,source_id text,body text,title text,style text,end_id bigint,sort_order integer)
  where verse_id is null or body is null or char_length(btrim(body)) not between 1 and 20000 or body ~ '\{\{fn:[0-9]+\}\}'
    or (source_id is not null and source_id !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$')
    or (p_kind='commentary' and (style is null or style not in ('lemma','note','callout') or title is null or title ~ '(^[[:space:]]|[[:space:]]$)' or char_length(title)>200 or (style='callout' and btrim(title)='') or (sort_order is not null and sort_order<0)))
    or (p_kind='translation' and (title is not null or style is not null or end_id is not null or sort_order is not null))
 ) then raise exception 'Invalid import rows' using errcode='22023'; end if;
 if exists(select 1 from jsonb_to_recordset(p_rows) x(source_id text) where source_id is not null group by source_id having count(*)>1)
 or (p_kind='translation' and exists(select 1 from jsonb_to_recordset(p_rows) x(verse_id bigint) group by verse_id having count(*)>1)) then raise exception 'Duplicate rows' using errcode='22023';end if;
 -- Verify all targets against the real, supported canonical corpus, not display aliases.
 if exists(select 1 from jsonb_to_recordset(p_rows) x(verse_id bigint,end_id bigint) where not exists(
  select 1 from public.verses a join public.chapters ch on ch.id=a.chapter_id join public.books b on b.id=ch.book_id join public.works w on w.id=b.work_id
  where a.id=x.verse_id and a.number>0 and a.suffix='' and w.slug in ('tanakh','nt')
  and not exists(select 1 from public.verses same where same.chapter_id=a.chapter_id and same.number=a.number and same.id<>a.id)
  and (x.end_id is null or exists(select 1 from public.verses z where z.id=x.end_id and z.chapter_id=a.chapter_id and z.number>a.number and z.number-a.number<=1000 and z.suffix=''
   and (select count(*) from public.verses middle where middle.chapter_id=a.chapter_id and middle.number between a.number and z.number)=z.number-a.number+1
   and not exists(select 1 from public.verses middle where middle.chapter_id=a.chapter_id and middle.number between a.number and z.number and middle.suffix<>'')
  ))
 )) then raise exception 'Invalid canonical verse' using errcode='22023';end if;
 for v in select distinct x.verse_id from jsonb_to_recordset(p_rows) x(verse_id bigint) order by 1 loop
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||p_project||':'||v,0));
 end loop;
 if p_kind='translation' then
  -- Existing translation saves lock this row through the trigger. We only insert missing rows;
  -- the unique constraint detects an independently created translation and aborts the batch.
  select s.edition into edition from public.project_translation_settings s where s.project_id=p_project;
  edition:=coalesce(edition,'standard');
 end if;
 insert into private.project_import_batches(project_id,actor_id,request_id,file_hash,kind,numbering)
 values(p_project,actor,p_request,p_hash,p_kind,p_numbering) returning id into batch;
 for r in select x.* from jsonb_array_elements(p_rows) with ordinality a(value,ord)
 cross join lateral jsonb_to_record(a.value) x(verse_id bigint,source_id text,body text,title text,style text,end_id bigint,sort_order integer)
 order by x.verse_id,coalesce(x.sort_order,2147483647),a.ord
 loop
  if r.source_id is not null and exists(select 1 from private.project_import_source_history h where h.project_id=p_project and h.source_id=r.source_id) then
    raise exception 'Source history changed; review again' using errcode='40001';end if;
  if p_kind='commentary' then
   if exists(select 1 from public.commentaries n where n.project_id=p_project and n.verse_id=r.verse_id and n.end_verse_id is not distinct from r.end_id
    and coalesce(n.title,'')=r.title and n.body=r.body and n.kind=r.style) then raise exception 'Commentary changed; review again' using errcode='40001';end if;
   -- Plain text is stored as text nodes, never interpreted as HTML.
   select jsonb_build_object('type','doc','content',jsonb_agg(case when value='' then jsonb_build_object('type','paragraph') else jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',value))) end order by ord))
    into doc from regexp_split_to_table(r.body,E'\\n') with ordinality t(value,ord);
   inserted:=public.studio_save_commentary(p_project,r.verse_id,null,r.style,r.title,r.body,doc,r.end_id,'[]'::jsonb);
   select n.updated_at,encode(sha256(convert_to(to_jsonb(n)::text,'UTF8')),'hex') into changed,state_hash from public.commentaries n where n.id=inserted;
   source_hash:=encode(sha256(convert_to(json_build_array('commentary',r.verse_id,r.end_id,r.title,r.body,r.style,r.sort_order)::text,'UTF8')),'hex');
  else
   -- Do not replace even a reset row. No silent mutation of a colleague's project text.
   if exists(select 1 from public.project_verse_translation_footnotes f where f.project_id=p_project and f.verse_id=r.verse_id) then raise exception 'Translation protected; review again' using errcode='40001';end if;
   insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
   select p_project,r.verse_id,r.body,t.id,actor,true,edition from public.verses a join public.chapters ch on ch.id=a.chapter_id join public.books b on b.id=ch.book_id join public.works w on w.id=b.work_id
   join public.translations t on t.slug=case w.slug when 'tanakh' then 'jps-1917' else 'web' end where a.id=r.verse_id
   on conflict(project_id,verse_id) do nothing returning updated_at into changed;
   if not found then raise exception 'Translation changed; review again' using errcode='40001';end if;
   inserted:=null;
   select encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') into state_hash from public.project_verse_translations t where t.project_id=p_project and t.verse_id=r.verse_id;
   source_hash:=encode(sha256(convert_to(json_build_array('translation',r.verse_id,'en',r.body)::text,'UTF8')),'hex');
  end if;
  if r.source_id is not null then insert into private.project_import_source_history(project_id,source_id,kind,verse_id,fingerprint) values(p_project,r.source_id,p_kind,r.verse_id,source_hash);end if;
  insert into private.project_import_batch_rows(batch_id,verse_id,commentary_id,source_id,revision,row_hash) values(batch,r.verse_id,inserted,r.source_id,changed,state_hash);
 end loop;
 return private.project_import_receipt_json(batch);
end $$;
revoke all on function public.project_import_commit(bigint,uuid,text,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.project_import_commit(bigint,uuid,text,text,text,jsonb) to authenticated;

create function public.project_import_undo(p_project bigint,p_batch uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b private.project_import_batches%rowtype; r record; row_version timestamptz; state_hash text; v bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended('drashx:import:'||p_project,0));
 select * into b from private.project_import_batches x where x.id=p_batch and x.project_id=p_project and x.actor_id=auth.uid() for update;
 if not found or not coalesce(private.project_import_commit_allowed(p_project,b.kind),false) or (b.kind='commentary' and not private.has_project_permission(p_project,'delete_commentary')) then
  raise exception 'Undo unavailable' using errcode='42501';end if;
 if b.undone_at is not null then return private.project_import_receipt_json(b.id);end if;
 for v in select distinct verse_id from private.project_import_batch_rows where batch_id=b.id order by 1 loop
  perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||p_project||':'||v,0));
 end loop;
 -- Lock and verify every row first. Do not delete any text if one row has changed
 -- or acquired a reply/footnote. Never restore stale data over a later edit.
 for r in select * from private.project_import_batch_rows where batch_id=b.id order by id loop
  row_version:=null;state_hash:=null;
  if b.kind='commentary' then
   select n.updated_at,encode(sha256(convert_to(to_jsonb(n)::text,'UTF8')),'hex') into row_version,state_hash from public.commentaries n where n.id=r.commentary_id and n.project_id=p_project and n.verse_id=r.verse_id and n.author_id=b.actor_id for update;
   if row_version is distinct from r.revision or state_hash is distinct from r.row_hash or exists(select 1 from public.project_commentary_discussions d where d.commentary_id=r.commentary_id) or exists(select 1 from public.commentary_footnotes f where f.commentary_id=r.commentary_id) then raise exception 'Imported writing changed; undo unavailable' using errcode='40001';end if;
  else
   select t.updated_at,encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') into row_version,state_hash from public.project_verse_translations t where t.project_id=p_project and t.verse_id=r.verse_id and t.updated_by=b.actor_id for update;
   if row_version is distinct from r.revision or state_hash is distinct from r.row_hash or exists(select 1 from public.project_verse_translation_footnotes f where f.project_id=p_project and f.verse_id=r.verse_id) then raise exception 'Imported writing changed; undo unavailable' using errcode='40001';end if;
  end if;
 end loop;
 -- Reuse original identity by deleting only the recorded inserts. A locked base
 -- edition remains locked, just as when an ordinary translation is reset.
 for r in select * from private.project_import_batch_rows where batch_id=b.id loop
  if b.kind='commentary' then delete from public.commentaries where id=r.commentary_id and project_id=p_project;
  else delete from public.project_verse_translations where project_id=p_project and verse_id=r.verse_id;end if;
  if r.source_id is not null then delete from private.project_import_source_history where project_id=p_project and source_id=r.source_id and kind=b.kind and verse_id=r.verse_id;end if;
 end loop;
 update private.project_import_batches set undone_at=now() where id=b.id;
 return private.project_import_receipt_json(b.id);
end $$;
revoke all on function public.project_import_undo(bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.project_import_undo(bigint,uuid) to authenticated;
commit;
