-- One rule for which works a project can translate, and from which base edition (#502).
-- Replaces the Bible-only checks repeated in thirteen functions. Only the two
-- reviewed Bible bases are on, so nothing changes until a row is switched on.
-- Base texts are never written here: an edit is still a project's own copy.
create table private.editable_translations (
  work_slug text primary key,
  translation_slug text not null,
  enabled boolean not null default false
);
alter table private.editable_translations enable row level security;
alter table private.editable_translations force row level security;
revoke all on private.editable_translations from public, anon, authenticated, service_role;
insert into private.editable_translations(work_slug,translation_slug,enabled) values
  ('tanakh','jps-1917',true),('nt','web',true),('book-of-mormon','bom-1920',false);

-- A base that forbids adaptation (such as CC BY-ND) can never be switched on, even by mistake.
create function private.check_editable_translation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.enabled and not exists (select 1 from public.translations t where t.slug=new.translation_slug
     and t.license ~* '^(public[- ]domain|cc[- ]by[- ][0-9.]+)( .*)?$' and t.license !~* '(^|[^a-z])(nd|nc)([^a-z]|$)') then
    raise exception 'This edition is not loaded or does not allow changes' using errcode='22023';
  end if;
  -- An edition people already edit from stays the edition they edit from.
  if tg_op='UPDATE' and (new.work_slug,new.translation_slug) is distinct from (old.work_slug,old.translation_slug) and exists (
    select 1 from public.project_verse_translations p join public.verses v on v.id=p.verse_id join public.chapters c on c.id=v.chapter_id
      join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where w.slug=old.work_slug and p.is_edited) then
    raise exception 'Projects already edit from this edition' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function private.check_editable_translation() from public, anon, authenticated, service_role;
create trigger check_editable_translation before insert or update on private.editable_translations
for each row execute function private.check_editable_translation();

-- The base edition a work is translated from, or null when it is read-only.
create function private.editable_translation(p_work text) returns text
language sql stable security definer set search_path='' as $$
  select translation_slug from private.editable_translations where work_slug=p_work and enabled
$$;
revoke all on function private.editable_translation(text) from public, anon, service_role;
grant execute on function private.editable_translation(text) to authenticated;

-- What the editor may offer. Works switched on, nothing else.
create function public.editable_translation_works() returns jsonb
language sql stable security definer set search_path='' as $$
  select case when auth.uid() is not null then coalesce(jsonb_agg(jsonb_build_object('work',work_slug,'translation',translation_slug) order by work_slug),'[]'::jsonb) end
  from private.editable_translations where enabled
$$;
revoke all on function public.editable_translation_works() from public, anon, service_role;
grant execute on function public.editable_translation_works() to authenticated;

-- The same rule at the tables, so a direct write cannot go around the functions.
-- Deleting stays allowed, and so do changes that leave the wording alone (such as
-- clearing the editor's name when an account is deleted).
create function private.guard_editable_collection() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and tg_table_name='project_verse_translations'
     and (to_jsonb(new)-array['updated_by','updated_at','base_translation_id'])=(to_jsonb(old)-array['updated_by','updated_at','base_translation_id']) then
    return new;
  end if;
  if not exists (select 1 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
     join public.works w on w.id=b.work_id where v.id=new.verse_id and private.editable_translation(w.slug) is not null) then
    raise exception 'This text cannot be edited' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_editable_collection() from public, anon, authenticated, service_role;
create trigger editable_collection_only before insert or update on public.project_verse_translations
for each row execute function private.guard_editable_collection();
create trigger editable_collection_only before insert or update on public.project_verse_translation_footnotes
for each row execute function private.guard_editable_collection();

-- The functions below are unchanged apart from asking the rule above.
-- The two unnamed saves at the end now also refuse a work with no editable base;
-- before, a direct request could store an edit on a read-only text.
-- From 20261223154500.
create or replace function private.commit_project_translation_name(
 p_project bigint,p_work bigint,p_edition_id bigint,p_name text,p_revision bigint
) returns bigint language plpgsql security definer set search_path='' as $$
declare old_row private.project_named_translation_editions%rowtype; active_base text; clean text; result bigint;
begin
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot name this translation' using errcode='42501';end if;
 if not exists(select 1 from public.works where id=p_work and private.editable_translation(slug) is not null) then
  raise exception 'Unsupported work' using errcode='22023';end if;
 -- First-name races across different verses serialize on this same project/work.
 perform pg_advisory_xact_lock(hashtextextended('named-translation/'||p_project::text||'/'||p_work::text,0));
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot name this translation' using errcode='42501';end if;
 select * into old_row from private.project_named_translation_editions where project_id=p_project and work_id=p_work for update;
 if old_row.id is distinct from p_edition_id then
  raise exception 'Translation name changed; reopen editor' using errcode='40001';end if;
 select s.edition into active_base from public.project_translation_settings s where s.project_id=p_project and s.locked_at is not null;
 if old_row.id is not null and old_row.base_edition is distinct from active_base then
  raise exception 'Translation provenance changed' using errcode='40001';end if;
 if p_revision is null then
  if p_name is not null then raise exception 'Unexpected translation name' using errcode='22023';end if;
  return old_row.id;
 end if;
 clean:=private.clean_named_translation(p_name);
 if clean is null then raise exception 'Enter a valid translation name' using errcode='22023';end if;
 if coalesce(old_row.revision,0)<>p_revision then
  raise exception 'Translation name changed; retry' using errcode='40001';end if;
 if active_base is null or exists(
   select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
    join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
   where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from active_base
 ) then raise exception 'Translation provenance unavailable' using errcode='40001';end if;
 if old_row.id is null then
   if not exists(
    select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
     join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
    where t.project_id=p_project and b.work_id=p_work and t.is_edited
   ) then raise exception 'Save the first translation edit before naming' using errcode='22023';end if;
   insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition)
   values(p_project,p_work,clean,active_base) returning id into result;
 else
   update private.project_named_translation_editions set display_name=clean,revision=revision+1,updated_at=now()
    where id=old_row.id returning id into result;
 end if;
 return result;
end $$;

-- From 20261223155600.
create or replace function private.replace_scope_valid(p_project bigint,p_work bigint,p_edition bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.manuscript_replace_available() and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary')) and exists(
 select 1 from private.project_named_translation_editions e join public.project_translation_settings s on s.project_id=e.project_id
 join public.works w on w.id=e.work_id where e.project_id=p_project and e.work_id=p_work and e.id=p_edition
 and private.editable_translation(w.slug) is not null and s.locked_at is not null and s.edition=e.base_edition
 and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from e.base_edition))
$$;

-- From 20261225220000.
create or replace function private.replace_effective_scope_valid(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.manuscript_replace_available() and private.can_read(p_project)
 and p_kind in ('all','translation','commentary','article') and p_base in ('standard','asv-1901')
 and exists (
  select 1 from public.works w
   left join public.project_translation_settings s on s.project_id=p_project
   left join private.project_named_translation_editions e on e.project_id=p_project and e.work_id=w.id
  where w.id=p_work and private.editable_translation(w.slug) is not null and coalesce(s.edition,'standard')=p_base
    and ((p_edition is null and p_revision=0 and e.id is null and p_kind='translation' and p_base='standard' and private.has_project_permission(p_project,'edit_translation'))
      or (p_edition is not null and e.id=p_edition and e.revision=p_revision and e.base_edition=p_base and s.locked_at is not null
          and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary'))))
    and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
      join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from p_base)
 )
$$;

-- From 20261225220000.
create or replace function private.replace_effective_translation_rows(p_project bigint,p_work bigint,p_base text,p_book bigint,p_after bigint,p_record bigint,p_limit integer default null,p_records bigint[] default null)
returns table(kind text,id bigint,book_id bigint,place text,book_slug text,chapter integer,verse integer,record jsonb)
language sql stable security definer set search_path='' as $$
 select 'translation',v.id,b.id,b.title||' '||c.number||':'||v.number||v.suffix,b.slug,c.number,v.number,
  jsonb_build_object('body',case when t.is_edited then t.body else native.body end,
   'verse_id',v.id,'base_edition',p_base,'base_translation_id',case when t.is_edited then t.base_translation_id else standard.id end,
   '_stored',case when t.verse_id is not null then to_jsonb(t) end,
   '_bulkOnly',bulk.verse_id is not null,
   '_notes',coalesce((select jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order)
       from public.project_verse_translation_footnotes n where n.project_id=p_project and n.verse_id=v.id),'[]'::jsonb))
 from public.books b join public.works w on w.id=b.work_id
 join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id
 left join public.translations standard on standard.slug=private.editable_translation(w.slug)
 left join public.verse_translations native on native.verse_id=v.id and native.translation_id=standard.id
 left join public.project_verse_translations t on t.verse_id=v.id and t.project_id=p_project
 left join private.project_bulk_translation_only bulk on bulk.project_id=p_project and bulk.verse_id=v.id
 where b.work_id=p_work and private.editable_translation(w.slug) is not null and private.has_project_permission(p_project,'edit_translation')
 and (p_book is null or b.id=p_book) and (p_after is null or v.id>p_after) and (p_record is null or v.id=p_record) and (p_records is null or v.id=any(p_records))
 and (t.is_edited or (p_base='standard' and native.body is not null and btrim(native.body)<>''))
 order by v.id limit p_limit
$$;

-- From 20261225220000.
create or replace function public.manuscript_replace_preview_page_v2(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text,p_book bigint,p_after bigint default null,p_limit integer default 600)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; next_id bigint; more boolean; fetched int; kept int; source_count int;
begin
 if p_kind not in ('translation','commentary','article') or p_kind is null
   or not coalesce(private.replace_effective_scope_valid(p_project,p_work,p_edition,p_revision,p_base,p_kind),false)
   or (p_book is not null and not exists(select 1 from public.books where id=p_book and work_id=p_work))
   or p_limit is null or p_limit not between 1 and 1000 or (p_after is not null and p_after<1)
 then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 if p_kind='translation' and not private.has_project_permission(p_project,'edit_translation') then
  raise exception 'Cannot edit this translation' using errcode='42501';end if;
 if p_kind='translation' and p_base='standard' and p_after is null then
  select count(*) into source_count from public.books b join public.works w on w.id=b.work_id
  join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id
  join public.translations t on t.slug=private.editable_translation(w.slug)
  join public.verse_translations n on n.verse_id=v.id and n.translation_id=t.id
  where b.work_id=p_work and (p_book is null or b.id=p_book);
 end if;
 with candidates as materialized (
  select r.id,to_jsonb(r) item from (
   select * from private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,p_after,null,p_limit+1) where p_kind='translation'
   union all
   select * from private.replace_rows(p_project,p_work,p_edition,p_kind,p_book) r
    where p_kind in ('commentary','article') and (p_after is null or r.id>p_after)
  ) r order by id limit p_limit+1
 ), sized as (
  select id,item,row_number() over(order by id) seq,sum(octet_length(item::text)+2) over(order by id) bytes from candidates
 )
 select coalesce(jsonb_agg(item order by id) filter(where seq<=p_limit and bytes<=1500000),'[]'::jsonb),
    max(id) filter(where seq<=p_limit and bytes<=1500000),count(*)::int,
    count(*) filter(where seq<=p_limit and bytes<=1500000)::int
 into rows,next_id,fetched,kept from sized;
 more:=fetched>kept;
 if more and kept=0 then raise exception 'A manuscript record is too large to review' using errcode='22023';end if;
 return jsonb_build_object('rows',rows,'next',case when more then next_id end,'sourceCount',source_count);
end $$;

-- From 20261226000000.
create or replace function public.my_project_named_translations(p_project bigint,p_work bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.named_project_translations_available() and private.can_read(p_project) then
 jsonb_build_object('editable',private.has_project_permission(p_project,'edit_translation') and public.has_current_legal_acceptance(auth.uid()),
 'metadataAvailable',true,
 'items',coalesce((
  select jsonb_agg(jsonb_build_object(
   'workId', w.id, 'workSlug',w.slug,'workTitle',w.title,
   'editionId',e.id,'name',e.display_name,'revision',coalesce(e.revision,0),
   'abbreviation',e.abbreviation,'editionYear',e.edition_year,
   'baseEdition',coalesce(e.base_edition,s.edition,'standard'),
   'originalSlug',case when coalesce(e.base_edition,s.edition,'standard')='asv-1901' and w.slug in ('tanakh','nt') then 'asv-1901' else private.editable_translation(w.slug) end,
   'legacy',e.id is null and edits.present,
   'consistent',not exists(
     select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
       join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where t.project_id=p_project and b.work_id=w.id and t.is_edited
       and t.base_edition is distinct from coalesce(e.base_edition,s.edition,'standard')
    ) and (e.id is null or e.base_edition=coalesce(s.edition,'standard'))
   ) order by w.sort_order)
  from public.works w
  left join private.project_named_translation_editions e on e.project_id=p_project and e.work_id=w.id
  left join public.project_translation_settings s on s.project_id=p_project
  cross join lateral (select exists(select 1 from public.project_verse_translations t
      join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id
      join public.books b on b.id=c.book_id where t.project_id=p_project and b.work_id=w.id and t.is_edited) present) edits
  where private.editable_translation(w.slug) is not null and ((p_work is not null and w.id=p_work) or
    (p_work is null and (e.id is not null or edits.present)))
 ),'[]'::jsonb)) end
$$;

-- From 20261222232002.
create or replace function public.project_import_catalog(p_project bigint,p_kind text,p_chapters jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb; begin
 if not coalesce(private.project_import_allowed(p_project,p_kind),false) or jsonb_typeof(p_chapters) is distinct from 'array' or jsonb_array_length(p_chapters)>1600 then return null;end if;
 if exists(select 1 from jsonb_array_elements(p_chapters) x where jsonb_typeof(x)<>'object'
    or coalesce(x->>'book','') !~ '^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$' or coalesce(x->>'chapter','') !~ '^[1-9][0-9]{0,8}$') then return null;end if;
 with wanted as(select distinct book,chapter from jsonb_to_recordset(p_chapters) x(book text,chapter integer)),
 matches as(select b.osis_code book,c.number chapter,v.number verse,v.id
 from wanted x join public.books b on b.osis_code=x.book
 join public.works w on w.id=b.work_id and private.editable_translation(w.slug) is not null
 join public.chapters c on c.book_id=b.id and c.number=x.chapter
 join public.verses v on v.chapter_id=c.id and v.number>0)
 select coalesce(jsonb_agg(to_jsonb(m) order by m.book,m.chapter,m.verse,m.id),'[]'::jsonb) into result from matches m;
 if jsonb_array_length(result)>35000 then return null;end if;
 return result;
end $$;

-- From 20261223030300.
create or replace function public.project_import_commit(p_project bigint,p_request uuid,p_hash text,p_kind text,p_numbering text,p_rows jsonb) returns jsonb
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
  where a.id=x.verse_id and a.number>0 and a.suffix='' and private.editable_translation(w.slug) is not null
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
   join public.translations t on t.slug=private.editable_translation(w.slug) where a.id=r.verse_id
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

-- From 20261222232002.
create or replace function public.project_import_snapshot(p_project bigint,p_kind text,p_verses bigint[],p_sources text[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare actor uuid:=auth.uid();notes jsonb:='[]';translations jsonb:='[]';history jsonb:='[]'; size_bytes bigint;row_count bigint;begin
 if not coalesce(private.project_import_allowed(p_project,p_kind),false) or p_verses is null or cardinality(p_verses)>10000 or p_sources is null or cardinality(p_sources)>10000 then return null;end if;
 if exists(select 1 from unnest(p_verses) requested(id) where id is null or not exists(
  select 1 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id and private.editable_translation(w.slug) is not null where v.id=requested.id and v.number>0
 )) or exists(select 1 from unnest(p_sources) s where s is null or s !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$') then return null;end if;
 if p_kind='commentary' then
  select count(*),coalesce(sum(octet_length(c.body)+octet_length(coalesce(c.title,''))),0) into row_count,size_bytes from public.commentaries c where c.project_id=p_project and c.verse_id=any(p_verses);
  if row_count>20000 or size_bytes>4194304 then return jsonb_build_object('error','snapshot_limit');end if;
  select coalesce(jsonb_agg(jsonb_build_object('verseId',c.verse_id,'endVerseId',c.end_verse_id,'title',coalesce(c.title,''),'body',c.body,'style',c.kind,'sourceId',null)),'[]') into notes
  from public.commentaries c where c.project_id=p_project and c.verse_id=any(p_verses);
 else
  select coalesce(sum(octet_length(t.body)),0) into size_bytes from public.project_verse_translations t where t.project_id=p_project and t.verse_id=any(p_verses);
  if size_bytes>4194304 then return jsonb_build_object('error','snapshot_limit');end if;
  select coalesce(jsonb_agg(jsonb_build_object('verseId',t.verse_id,'body',t.body,'edited',t.is_edited,'updatedBy',t.updated_by,'revision',t.updated_at::text,
   'hasFootnotes',exists(select 1 from public.project_verse_translation_footnotes f where f.project_id=p_project and f.verse_id=t.verse_id))),'[]') into translations
  from public.project_verse_translations t where t.project_id=p_project and t.verse_id=any(p_verses);
 end if;
 select coalesce(sum(octet_length(h.fingerprint)),0) into size_bytes from private.project_import_source_history h where h.project_id=p_project and h.source_id=any(p_sources);
 if size_bytes>4194304 then return jsonb_build_object('error','snapshot_limit');end if;
 select coalesce(jsonb_agg(jsonb_build_object('sourceId',h.source_id,'verseId',h.verse_id,'kind',h.kind,'fingerprint',h.fingerprint)),'[]') into history
 from private.project_import_source_history h where h.project_id=p_project and h.source_id=any(p_sources);
 return jsonb_build_object('projectId',p_project,'actorId',actor,'commentary',notes,'translations',translations,'sourceHistory',history);
end $$;

-- From 20261223154500.
create or replace function public.studio_save_named_translation_checked(
 p_project bigint,p_work bigint,p_edition_id bigint,p_name text,
 p_book text,p_chapter integer,p_verse bigint,p_body text,p_notes jsonb,
 p_edition text,p_expected_updated_at timestamptz,p_expected_notes jsonb
) returns bigint language plpgsql security invoker set search_path='' as $$
begin
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot edit this translation' using errcode='42501';end if;
 if not exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id
    join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
    where v.id=p_verse and b.work_id=p_work and b.slug=p_book and c.number=p_chapter and private.editable_translation(w.slug) is not null)
 then raise exception 'Verse is not in selected category' using errcode='22023';end if;
 if p_body is not null and p_edition_id is null and p_name is null then
  raise exception 'Name the edited translation' using errcode='22023';end if;
 if p_name is not null and (p_edition_id is not null or p_body is null) then
  raise exception 'Unexpected translation name' using errcode='22023';end if;
 perform public.studio_save_translation_checked(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes);
 return private.commit_project_translation_name(p_project,p_work,p_edition_id,p_name,case when p_name is not null then 0 end);
end $$;

-- From 20261226000000.
create or replace function public.studio_save_named_translation_metadata_checked(
 p_project bigint,p_work bigint,p_name text,p_book text,p_chapter integer,p_verse bigint,p_body text,p_notes jsonb,
 p_edition text,p_expected_updated_at timestamptz,p_expected_notes jsonb,p_abbreviation text,p_edition_year integer
) returns bigint language plpgsql security invoker set search_path='' as $$
begin
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot edit this translation' using errcode='42501';end if;
 if not exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id
    join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
    where v.id=p_verse and b.work_id=p_work and b.slug=p_book and c.number=p_chapter and private.editable_translation(w.slug) is not null)
 then raise exception 'Verse is not in selected category' using errcode='22023';end if;
 if p_body is null or p_name is null then raise exception 'Name the edited translation' using errcode='22023';end if;
 perform public.studio_save_translation_checked(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes);
 return private.commit_named_translation_metadata(p_project,p_work,null,p_name,0,p_abbreviation,p_edition_year);
end $$;

-- From 20261225220000.
create or replace function public.studio_save_translation_base(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text
) returns void language plpgsql security invoker set search_path = ''
as $$
declare active_edition text;
begin
  if not coalesce(private.has_project_permission(p_project,'edit_translation'), false) then
    raise exception 'Cannot edit this project' using errcode='42501';
  end if;
  select s.edition into active_edition from public.project_translation_settings s where s.project_id=p_project;
  if p_edition is distinct from coalesce(active_edition,'standard') then
    raise exception 'The project translation changed; reopen the editor' using errcode='40001';
  end if;
  if p_body is not null and char_length(btrim(p_body)) not between 1 and 20000 then
    raise exception 'Choose a valid translation' using errcode='22023';
  end if;
  if coalesce(jsonb_typeof(p_notes),'') <> 'array' then raise exception 'Invalid footnotes'; end if;
  if jsonb_array_length(p_notes) > 100 or exists (
    select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer, body text)
    where sort_order is null or sort_order not between 1 and 9999 or body is null or char_length(btrim(body)) not between 1 and 12000
  ) then raise exception 'Invalid footnote'; end if;
  insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
  select p_project,v.id,coalesce(p_body,t.body,''),standard.id,(select auth.uid()),p_body is not null,p_edition
  from public.books b
  join public.chapters c on c.book_id=b.id
  join public.verses v on v.chapter_id=c.id
  join public.works work on work.id=b.work_id
  join public.translations standard on standard.slug=private.editable_translation(work.slug)
  left join public.verse_translations t on t.verse_id=v.id and t.translation_id=standard.id
  where b.slug=p_book and c.number=p_chapter and v.id=p_verse
  on conflict (project_id,verse_id) do update
    set body=excluded.body,base_translation_id=excluded.base_translation_id,
      updated_by=excluded.updated_by,is_edited=excluded.is_edited,base_edition=excluded.base_edition;
  if not found then raise exception 'Verse is not in this chapter' using errcode='22023'; end if;
  perform private.clear_bulk_translation_only(p_project,p_verse);
  if p_body is not null then
    insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body)
    select p_project,p_verse,n.sort_order,btrim(n.body)
    from jsonb_to_recordset(p_notes) as n(sort_order integer,body text)
    on conflict (project_id,verse_id,sort_order) do update set body=excluded.body;
  end if;
end $$;

-- From 20261223054010.
create or replace function public.studio_save_translation_checked(
  p_project bigint, p_book text, p_chapter integer, p_verse bigint,
  p_body text, p_notes jsonb, p_edition text,
  p_expected_updated_at timestamptz, p_expected_notes jsonb
) returns void language plpgsql security invoker set search_path=''
as $$
declare
  observed timestamptz;
  current_notes jsonb;
begin
  if (select auth.uid()) is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false) then
    raise exception 'Cannot edit this project' using errcode='42501';
  end if;
  if p_expected_notes is null or jsonb_typeof(p_expected_notes)<>'array' or jsonb_array_length(p_expected_notes)>100 then
    raise exception 'Invalid translation revision' using errcode='22023';
  end if;
  -- Existing writers update the translation row before reconciling footnotes.
  -- Lock it before evaluating the displayed snapshot.
  select t.updated_at into observed from public.project_verse_translations t
    where t.project_id=p_project and t.verse_id=p_verse for update;
  if observed is distinct from p_expected_updated_at then
    raise exception 'Translation revision changed' using errcode='40001';
  end if;
  if observed is null then
    -- Reserve an absent target via the existing unique project/verse key.
    -- A concurrent first editor wins; a conflict must not turn into an upsert.
    -- All of this rolls back if exact save rejects permissions, verse or edition.
    insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
    select p_project,v.id,coalesce(t.body,''),standard.id,(select auth.uid()),false,p_edition
      from public.books b join public.chapters c on c.book_id=b.id
      join public.verses v on v.chapter_id=c.id join public.works w on w.id=b.work_id
      join public.translations standard on standard.slug=private.editable_translation(w.slug)
      left join public.verse_translations t on t.verse_id=v.id and t.translation_id=standard.id
      where b.slug=p_book and c.number=p_chapter and v.id=p_verse
      on conflict(project_id,verse_id) do nothing;
    if not found then raise exception 'Translation revision changed or passage unavailable' using errcode='40001';end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb)
    into current_notes from public.project_verse_translation_footnotes n
    where n.project_id=p_project and n.verse_id=p_verse;
  if current_notes is distinct from p_expected_notes then
    raise exception 'Translation footnotes changed' using errcode='40001';
  end if;
  perform public.studio_save_translation_exact(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition);
end $$;
