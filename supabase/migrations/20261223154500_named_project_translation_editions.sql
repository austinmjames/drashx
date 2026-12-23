-- #456: one private named working translation per existing verse corpus.
-- The legacy project/verse storage and its locked public base remain unchanged.
begin;
create table private.named_translation_controls(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into private.named_translation_controls default values;
alter table private.named_translation_controls enable row level security;
revoke all on private.named_translation_controls from public,anon,authenticated,service_role;
create table private.project_named_translation_editions(
 id bigint generated always as identity primary key,
 project_id bigint not null references public.projects(id) on delete cascade,
 work_id bigint not null references public.works(id) on delete restrict,
 display_name text not null check(char_length(display_name) between 1 and 120),
 base_edition text not null check(base_edition in ('standard','asv-1901')),
 revision bigint not null default 1 check(revision>0),
 updated_at timestamptz not null default now(),
 unique(project_id,work_id)
);
alter table private.project_named_translation_editions enable row level security;
revoke all on private.project_named_translation_editions from public,anon,authenticated,service_role;
revoke all on sequence private.project_named_translation_editions_id_seq from public,anon,authenticated,service_role;
-- No backfill, automatic naming, source changes, or text migration.
create function public.named_project_translations_available() returns boolean
language sql stable security definer set search_path='' as $$
 select private.identity_card_actor_allowed() and coalesce((select enabled from private.named_translation_controls where singleton),false)
$$;
revoke all on function public.named_project_translations_available() from public,anon,authenticated,service_role;
grant execute on function public.named_project_translations_available() to authenticated;

create function private.clean_named_translation(p_name text) returns text
language sql immutable set search_path='' as $$
 select case when p_name is not null and char_length(btrim(p_name)) between 1 and 120
  and btrim(p_name) !~ '^[[:space:] ]*$' and p_name !~ '[[:cntrl:]]'
  and p_name !~ U&'[\061C\200E\200F\202A-\202E\2066-\2069]' then btrim(p_name) end
$$;
revoke all on function private.clean_named_translation(text) from public,anon,authenticated,service_role;

-- The selected category is always the actual work ID. For now only the two
-- already editable verse corpora have a verified source base mapping.
create function public.my_project_named_translations(p_project bigint,p_work bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when public.named_project_translations_available() and private.can_read(p_project) then
 jsonb_build_object('editable',private.has_project_permission(p_project,'edit_translation') and public.has_current_legal_acceptance(auth.uid()),
 'items',coalesce((
  select jsonb_agg(jsonb_build_object(
   'workId', w.id, 'workSlug',w.slug,'workTitle',w.title,
   'editionId',e.id,'name',e.display_name,'revision',coalesce(e.revision,0),
   'baseEdition',coalesce(e.base_edition,s.edition,'standard'),
   'originalSlug',case when coalesce(e.base_edition,s.edition,'standard')='asv-1901' then 'asv-1901'
                       when w.slug='tanakh' then 'jps-1917' else 'web' end,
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
  where w.slug in ('tanakh','nt') and ((p_work is not null and w.id=p_work) or
    (p_work is null and (e.id is not null or edits.present)))
 ),'[]'::jsonb)) end
$$;
revoke all on function public.my_project_named_translations(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_project_named_translations(bigint,bigint) to authenticated;

-- Reusable explicit metadata operation. No text writes. A new name requires
-- an actually saved edit in this exact work (including explicit legacy naming).
-- NULL revision is a pure expected-ID assertion, with no change of name.
create function private.commit_project_translation_name(
 p_project bigint,p_work bigint,p_edition_id bigint,p_name text,p_revision bigint
) returns bigint language plpgsql security definer set search_path='' as $$
declare old_row private.project_named_translation_editions%rowtype; active_base text; clean text; result bigint;
begin
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot name this translation' using errcode='42501';end if;
 if not exists(select 1 from public.works where id=p_work and slug in ('tanakh','nt')) then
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
revoke all on function private.commit_project_translation_name(bigint,bigint,bigint,text,bigint) from public,anon,authenticated,service_role;
grant execute on function private.commit_project_translation_name(bigint,bigint,bigint,text,bigint) to authenticated;

create function public.name_project_translation_edition(p_project bigint,p_work bigint,p_edition_id bigint,p_name text,p_revision bigint)
returns bigint language sql security invoker set search_path='' as $$
 select private.commit_project_translation_name(p_project,p_work,p_edition_id,p_name,p_revision)
$$;
revoke all on function public.name_project_translation_edition(bigint,bigint,bigint,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.name_project_translation_edition(bigint,bigint,bigint,text,bigint) to authenticated;

-- Invoke the existing RLS checked verse save and metadata operation in the SAME
-- database transaction. The caller's supplied work/version may not be forged.
-- Metadata mismatch rolls the text/notes and first-edit lock back as well.
create function public.studio_save_named_translation_checked(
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
    where v.id=p_verse and b.work_id=p_work and b.slug=p_book and c.number=p_chapter and w.slug in ('tanakh','nt'))
 then raise exception 'Verse is not in selected category' using errcode='22023';end if;
 if p_body is not null and p_edition_id is null and p_name is null then
  raise exception 'Name the edited translation' using errcode='22023';end if;
 if p_name is not null and (p_edition_id is not null or p_body is null) then
  raise exception 'Unexpected translation name' using errcode='22023';end if;
 perform public.studio_save_translation_checked(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes);
 return private.commit_project_translation_name(p_project,p_work,p_edition_id,p_name,case when p_name is not null then 0 end);
end $$;
revoke all on function public.studio_save_named_translation_checked(bigint,bigint,bigint,text,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_save_named_translation_checked(bigint,bigint,bigint,text,text,integer,bigint,text,jsonb,text,timestamptz,jsonb) to authenticated;
commit;
