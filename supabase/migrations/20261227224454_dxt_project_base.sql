-- DXT project-base compatibility, selection, read, save and Find & Replace.
-- Default off: no editions published, no base identity registered, no data changed.

-- Private compatibility gate.
-- A published source-first edition may be faithfully rendered even where it
-- cannot be represented by the current one-row-per-canonical-verse editor.
-- Return canonical projections only for a complete bijective, reviewed book.
-- No data mutation, implicit default base, public grants or fallback.
create function private.dxt_book_canonical_projection(p_book bigint)
returns table(edition_id bigint, source_unit_key text, source_ref text, verse_id bigint, body text)
language sql stable security invoker set search_path='' as $$
  with target as (
    select b.id, b.slug, e.id as edition_id
    from public.books b
    join public.scripture_edition_collections e on e.work_id=b.work_id
    where b.id=p_book and e.edition_slug='dxt-2026'
      and e.language_code='en' and e.rights_reviewed and e.published_at is not null
      and e.license in ('public-domain','cc-by-4.0','cc-by-sa-4.0')
  ), canonical as (
    select v.id, v.omitted_in_base
    from target t
    join public.chapters c on c.book_id=t.id
    join public.verses v on v.chapter_id=c.id
  ), units as (
    select u.edition_id,u.source_unit_key,u.source_ref,u.body,u.alignment_state
    from target t
    join public.scripture_edition_chapters c on c.edition_id=t.edition_id and c.source_book_key=t.slug
    join public.scripture_edition_units u on u.edition_id=c.edition_id and u.source_chapter_key=c.source_chapter_key
  ), unit_counts as (
    select u.edition_id,u.source_unit_key,count(a.verse_id) as anchor_count,min(a.verse_id) as anchor_id
    from units u
    left join public.scripture_edition_unit_anchors a on a.edition_id=u.edition_id and a.source_unit_key=u.source_unit_key
    group by u.edition_id,u.source_unit_key
  ), canonical_counts as (
    select v.id,v.omitted_in_base,count(a.source_unit_key) as anchor_count
    from canonical v
    cross join target t
    left join public.scripture_edition_unit_anchors a on a.edition_id=t.edition_id and a.verse_id=v.id
    group by v.id,v.omitted_in_base
  ), candidate as (
    select u.edition_id,u.source_unit_key,u.source_ref,c.id as verse_id,u.body
    from units u
    join unit_counts a on a.edition_id=u.edition_id and a.source_unit_key=u.source_unit_key
    join canonical_counts c on c.id=a.anchor_id
    where u.alignment_state='mapped' and a.anchor_count=1 and c.anchor_count=1
      and not c.omitted_in_base and length(btrim(u.body)) between 1 and 20000
  ), counts as (
    select (select count(*) from canonical) as canonical_count,
           (select count(*) from units) as unit_count,
           (select count(*) from candidate) as candidate_count
  )
  select c.edition_id,c.source_unit_key,c.source_ref,c.verse_id,c.body
  from candidate c cross join counts n
  where n.canonical_count>0
    and n.canonical_count=n.unit_count
    and n.canonical_count=n.candidate_count
$$;
revoke all on function private.dxt_book_canonical_projection(bigint) from public,anon,authenticated,service_role;

-- Private predicate only. Call from owner-authorized transaction that selects
-- the base and serializes with first edit AND project scope changes. Do not
-- expose this as a client-facing option until editor/export/save and scope
-- mutation are wired to the same gate.
create function private.dxt_project_scope_compatible(p_project bigint)
returns boolean
language sql stable security invoker set search_path='' as $$
  select exists (select 1 from public.project_books pb where pb.project_id=p_project)
    and not exists (
      select 1 from public.project_books pb
      join public.books b on b.id=pb.book_id
      join public.works w on w.id=b.work_id
      where pb.project_id=p_project and (
        private.editable_translation(w.slug) is null
        or not exists (select 1 from private.dxt_book_canonical_projection(b.id))
      )
    )
$$;
revoke all on function private.dxt_project_scope_compatible(bigint) from public,anon,authenticated,service_role;

-- DXT selection and chapter read with exact source compatibility.
-- The DXT choice starts disabled. No source data is published or modified.
create table private.dxt_base_controls (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
alter table private.dxt_base_controls enable row level security;
alter table private.dxt_base_controls force row level security;
revoke all on private.dxt_base_controls from public,anon,authenticated,service_role;
insert into private.dxt_base_controls(singleton,enabled) values(true,false);

alter table public.project_translation_settings
  drop constraint project_translation_settings_edition_check,
  add constraint project_translation_settings_edition_check check (edition in ('standard','asv-1901','dxt-2026'));
alter table public.project_verse_translations
  drop constraint project_verse_translations_base_edition_check,
  add constraint project_verse_translations_base_edition_check check (base_edition in ('standard','asv-1901','dxt-2026'));
alter table private.project_named_translation_editions
  drop constraint project_named_translation_editions_base_edition_check,
  add constraint project_named_translation_editions_base_edition_check check (base_edition in ('standard','asv-1901','dxt-2026'));

-- Eligibility is separate from publication and can be disabled independently.
-- No project membership or edition contents are returned to another account.
create function private.project_dxt_base_available(p_project bigint)
returns boolean language sql stable security definer set search_path='' as $$
  select case when (select auth.uid()) is null or not exists(
      select 1 from public.projects p where p.id=p_project and p.owner_id=(select auth.uid())
    ) then false else
      coalesce((select enabled from private.dxt_base_controls where singleton),false)
      and not exists(select 1 from public.project_translation_settings s where s.project_id=p_project and s.locked_at is not null)
      and exists(select 1 from public.translations t where t.slug='dxt-2026' and t.language_code='en' and t.license='public-domain')
      and private.dxt_project_scope_compatible(p_project) end
$$;
revoke all on function private.project_dxt_base_available(bigint) from public,anon,authenticated,service_role;
grant execute on function private.project_dxt_base_available(bigint) to authenticated;

create function public.project_dxt_base_available(p_project bigint)
returns boolean language sql stable security invoker set search_path='' as $$
  select private.project_dxt_base_available(p_project)
$$;
revoke all on function public.project_dxt_base_available(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_dxt_base_available(bigint) to authenticated;

-- Serialize scope modifications and base selection against the same project
-- row, and preserve the existing first-edit lock on project settings.
create or replace function private.choose_project_translation(p_project bigint,p_edition text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Only the project owner can choose its translation' using errcode='42501';
  end if;
  perform 1 from public.projects p where p.id=p_project and p.owner_id=(select auth.uid()) for update;
  if not found then raise exception 'Only the project owner can choose its translation' using errcode='42501';end if;
  if p_edition is null or p_edition not in ('standard','asv-1901','dxt-2026') then
    raise exception 'Choose an available translation' using errcode='22023';
  end if;
  if exists(select 1 from public.project_translation_settings s where s.project_id=p_project and s.locked_at is not null) then
    return false;
  end if;
  if p_edition='dxt-2026' and not private.project_dxt_base_available(p_project) then
    raise exception 'DXT is not available for this project scope' using errcode='22023';
  end if;
  insert into public.project_translation_settings as settings(project_id,edition)
    values(p_project,p_edition)
    on conflict(project_id) do update set edition=excluded.edition where settings.locked_at is null
    returning true into changed;
  return coalesce(changed,false);
end $$;
revoke all on function private.choose_project_translation(bigint,text) from public,anon;
grant execute on function private.choose_project_translation(bigint,text) to authenticated;

-- Scope changes for all projects take the same lightweight project-row lock
-- before editing project_books. A deferred check validates the final scope
-- (not interim empty scope in an atomic replacement).
create function private.lock_dxt_base_scope()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    perform 1 from public.projects where id=new.project_id for update;
    return new;
  elsif tg_op='DELETE' then
    perform 1 from public.projects where id=old.project_id for update;
    return old;
  else
    perform 1 from public.projects where id in(old.project_id,new.project_id) order by id for update;
    return new;
  end if;
end $$;
revoke all on function private.lock_dxt_base_scope() from public,anon,authenticated,service_role;
create trigger lock_dxt_base_scope before insert or update or delete on public.project_books
for each row execute function private.lock_dxt_base_scope();

create function private.check_dxt_base_scope()
returns trigger language plpgsql security definer set search_path='' as $$
declare affected bigint[];
declare project_id_to_check bigint;
begin
  if tg_op='INSERT' then affected:=array[new.project_id];
  elsif tg_op='DELETE' then affected:=array[old.project_id];
  else affected:=array[old.project_id,new.project_id];end if;
  foreach project_id_to_check in array affected loop
    if exists(select 1 from public.projects p where p.id=project_id_to_check)
      and exists(select 1 from public.project_translation_settings s where s.project_id=project_id_to_check and s.edition='dxt-2026')
      and not private.dxt_project_scope_compatible(project_id_to_check) then
      raise exception 'The project uses DXT; every book must have a complete compatible DXT base' using errcode='22023';
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.check_dxt_base_scope() from public,anon,authenticated,service_role;
create constraint trigger check_dxt_base_scope
after insert or update or delete on public.project_books
deferrable initially deferred for each row execute function private.check_dxt_base_scope();

-- Existing DXT projects can read their immutable edition even when selection
-- is disabled for new projects. A full compatible book and an exact chapter
-- in the member's project are required; no silently substituted text.
create function private.project_dxt_base_chapter(p_project bigint,p_chapter bigint)
returns jsonb language sql stable security definer set search_path='' as $$
  select case when (select auth.uid()) is null
    or not private.can_read(p_project)
    or not exists(select 1 from public.project_translation_settings s where s.project_id=p_project and s.edition='dxt-2026')
    then null else (
      select jsonb_build_object('chapterId',c.id,'editionSlug','dxt-2026',
        'verses',jsonb_agg(jsonb_build_object(
          'verseId',v.id,'osisId',v.osis_id,'sourceUnitKey',p.source_unit_key,'sourceRef',p.source_ref,'body',p.body,
          'notes',coalesce((select jsonb_agg(jsonb_build_object(
            'id',n.source_note_key,'ordinal',n.ordinal,'label',n.label,'title',n.title,'anchor',n.anchor,
            'sourceId',n.supplied_note_id,'type',n.note_type,'body',n.body,'sources',n.sources
          ) order by n.ordinal) from public.scripture_edition_footnotes n
            where n.edition_id=p.edition_id and n.source_unit_key=p.source_unit_key),'[]'::jsonb)
        ) order by v.id))
      from public.chapters c
      join public.project_books pb on pb.book_id=c.book_id and pb.project_id=p_project
      join public.verses v on v.chapter_id=c.id
      join lateral private.dxt_book_canonical_projection(c.book_id) p on p.verse_id=v.id
      where c.id=p_chapter
      group by c.id
      having count(*) = (select count(*) from public.verses expected where expected.chapter_id=c.id)
    ) end
$$;
revoke all on function private.project_dxt_base_chapter(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function private.project_dxt_base_chapter(bigint,bigint) to authenticated;
create function public.project_dxt_base_chapter(p_project bigint,p_chapter bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.project_dxt_base_chapter(p_project,p_chapter)
$$;
revoke all on function public.project_dxt_base_chapter(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_dxt_base_chapter(bigint,bigint) to authenticated;

-- A DXT source identity must be registered only after publication
-- approval; this file never creates public translation rows or edits content.
-- The central trigger keeps direct editor saves, resets, imports, bulk
-- replacement and named-edition copies from assigning another base's identity.
create function private.guard_dxt_project_translation() returns trigger
language plpgsql security definer set search_path='' as $$
declare active_base text; dxt_id bigint; projected_body text;
begin
  -- Standard/ASV path is unchanged. An ordinary writer cannot use a DXT
  -- provenance flag on a project without an explicit selected DXT base.
  select edition into active_base from public.project_translation_settings where project_id=new.project_id;
  if coalesce(active_base,'standard')<>'dxt-2026' and new.base_edition<>'dxt-2026' then return new;end if;

  -- Serialize with owner selection using the settings row, without taking
  -- a project-row lock after a bulk writer already locked verse rows.
  select edition into active_base from public.project_translation_settings where project_id=new.project_id for update;
  if active_base is distinct from 'dxt-2026' or new.base_edition is distinct from 'dxt-2026' then
    raise exception 'The project translation changed; reopen the editor' using errcode='40001';
  end if;
  select t.id into dxt_id from public.translations t where t.slug='dxt-2026' and t.language_code='en' and t.license='public-domain';
  if dxt_id is null then raise exception 'DXT source identity is not approved' using errcode='22023';end if;
  perform 1 from public.project_books pb
  join public.verses v on v.id=new.verse_id
  join public.chapters c on c.id=v.chapter_id and c.book_id=pb.book_id
  where pb.project_id=new.project_id for key share of pb;
  if not found then raise exception 'DXT verse is outside project scope' using errcode='22023';end if;
  select p.body into projected_body
  from public.verses v join public.chapters c on c.id=v.chapter_id
  join public.project_books pb on pb.book_id=c.book_id and pb.project_id=new.project_id
  join lateral private.dxt_book_canonical_projection(c.book_id) p on p.verse_id=v.id
  where v.id=new.verse_id;
  if projected_body is null then raise exception 'No compatible DXT source text for this project verse' using errcode='22023';end if;
  new.base_translation_id:=dxt_id;
  if not new.is_edited then new.body:=projected_body;end if;
  return new;
end $$;
revoke all on function private.guard_dxt_project_translation() from public,anon,authenticated,service_role;
create trigger dxt_project_translation_provenance before insert or update on public.project_verse_translations
for each row execute function private.guard_dxt_project_translation();

-- Named translation metadata must identify the source actually selected.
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
   'originalSlug',case when coalesce(e.base_edition,s.edition,'standard')='dxt-2026' then 'dxt-2026' when coalesce(e.base_edition,s.edition,'standard')='asv-1901' and w.slug in ('tanakh','nt') then 'asv-1901' else private.editable_translation(w.slug) end,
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
revoke all on function public.my_project_named_translations(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_named_translations(bigint,bigint) to authenticated;

-- Extend effective manuscript replacement to a complete,
-- reviewed DXT project scope, without searching inherited source notes.
create or replace function private.replace_effective_scope_valid(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.manuscript_replace_available() and private.can_read(p_project)
 and p_kind in ('all','translation','commentary','article') and p_base in ('standard','asv-1901','dxt-2026')
 and (p_base<>'dxt-2026' or (private.dxt_project_scope_compatible(p_project) and exists(select 1 from public.translations t where t.slug='dxt-2026' and t.language_code='en' and t.license='public-domain')))
 and exists (
  select 1 from public.works w
   left join public.project_translation_settings s on s.project_id=p_project
   left join private.project_named_translation_editions e on e.project_id=p_project and e.work_id=w.id
  where w.id=p_work and private.editable_translation(w.slug) is not null and coalesce(s.edition,'standard')=p_base
    and ((p_edition is null and p_revision=0 and e.id is null and p_kind='translation' and p_base in ('standard','dxt-2026') and private.has_project_permission(p_project,'edit_translation'))
      or (p_edition is not null and e.id=p_edition and e.revision=p_revision and e.base_edition=p_base and s.locked_at is not null
          and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary'))))
    and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
      join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from p_base)
 )
$$;
revoke all on function private.replace_effective_scope_valid(bigint,bigint,bigint,bigint,text,text) from public,anon,authenticated,service_role;

create or replace function private.replace_effective_translation_rows(p_project bigint,p_work bigint,p_base text,p_book bigint,p_after bigint,p_record bigint,p_limit integer default null,p_records bigint[] default null)
returns table(kind text,id bigint,book_id bigint,place text,book_slug text,chapter integer,verse integer,record jsonb)
language sql stable security definer set search_path='' as $$
 with dxt_rows as materialized (
  select p.verse_id,p.body,t.id as translation_id
  from public.project_books pb
  join public.books chosen on chosen.id=pb.book_id
  join public.translations t on t.slug='dxt-2026' and t.language_code='en' and t.license='public-domain'
  cross join lateral private.dxt_book_canonical_projection(chosen.id) p
  where p_base='dxt-2026' and pb.project_id=p_project and chosen.work_id=p_work
   and (p_book is null or chosen.id=p_book)
 )
 select 'translation',v.id,b.id,b.title||' '||c.number||':'||v.number||v.suffix,b.slug,c.number,v.number,
  jsonb_build_object('body',case when t.is_edited then t.body when p_base='dxt-2026' then dxt.body else native.body end,
   'verse_id',v.id,'base_edition',p_base,'base_translation_id',case when t.is_edited then t.base_translation_id when p_base='dxt-2026' then dxt.translation_id else standard.id end,
   '_stored',case when t.verse_id is not null then to_jsonb(t) end,
   '_bulkOnly',bulk.verse_id is not null,
   '_notes',coalesce((select jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order)
       from public.project_verse_translation_footnotes n where n.project_id=p_project and n.verse_id=v.id),'[]'::jsonb))
 from public.books b join public.works w on w.id=b.work_id
 join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id
 left join public.translations standard on standard.slug=private.editable_translation(w.slug)
 left join public.verse_translations native on native.verse_id=v.id and native.translation_id=standard.id
 left join dxt_rows dxt on dxt.verse_id=v.id
 left join public.project_verse_translations t on t.verse_id=v.id and t.project_id=p_project
 left join private.project_bulk_translation_only bulk on bulk.project_id=p_project and bulk.verse_id=v.id
 where b.work_id=p_work and private.editable_translation(w.slug) is not null and private.has_project_permission(p_project,'edit_translation')
 and (p_book is null or b.id=p_book) and (p_after is null or v.id>p_after) and (p_record is null or v.id=p_record) and (p_records is null or v.id=any(p_records))
 and (p_base<>'dxt-2026' or dxt.verse_id is not null)
 and (t.is_edited or (p_base='standard' and native.body is not null and btrim(native.body)<>'') or (p_base='dxt-2026' and dxt.body is not null))
 order by v.id limit p_limit
$$;
revoke all on function private.replace_effective_translation_rows(bigint,bigint,text,bigint,bigint,bigint,integer,bigint[]) from public,anon,authenticated,service_role;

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
 if p_kind='translation' and p_base='dxt-2026' and p_after is null then
  select count(*) into source_count from private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,null,null,null);
 elsif p_kind='translation' and p_base='standard' and p_after is null then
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
revoke all on function public.manuscript_replace_preview_page_v2(bigint,bigint,bigint,bigint,text,text,bigint,bigint,integer) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_preview_page_v2(bigint,bigint,bigint,bigint,text,text,bigint,bigint,integer) to authenticated;
