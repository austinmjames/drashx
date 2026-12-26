-- #672: Optional, fixed work edition metadata. Family names remain shared
-- exactly as before. Legacy RPCs keep metadata unchanged.
begin;
create function private.clean_named_translation_abbreviation(p_abbreviation text) returns text
language sql immutable set search_path='' as $$
 select case when p_abbreviation is not null
 and char_length(trimmed) between 1 and 24
 and p_abbreviation ~ '[[:alnum:]]' and p_abbreviation !~ '[[:cntrl:]]'
 and p_abbreviation !~ U&'[\061C\200B\200E\200F\2028-\202E\2060\2066-\2069\FEFF]'
 then trimmed end
 from (select regexp_replace(p_abbreviation,U&'^[\0020\00A0\1680\2000-\200A\202F\205F\3000]+|[\0020\00A0\1680\2000-\200A\202F\205F\3000]+$','','g') trimmed) cleaned
$$;
revoke all on function private.clean_named_translation_abbreviation(text) from public,anon,authenticated,service_role;

alter table private.project_named_translation_editions
 add column abbreviation text check(abbreviation is null or (private.clean_named_translation_abbreviation(abbreviation) is not null and abbreviation=private.clean_named_translation_abbreviation(abbreviation))),
 add column edition_year integer check(edition_year between 1 and 9999);

-- Existing member-scoped API: add only optional fields and capability.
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

create function private.validate_named_translation_metadata(p_abbreviation text,p_edition_year integer) returns text
language plpgsql immutable set search_path='' as $$
declare clean text:=private.clean_named_translation_abbreviation(p_abbreviation);
begin
 if (p_abbreviation is not null and clean is null) or (p_edition_year is not null and p_edition_year not between 1 and 9999)
 then raise exception 'Enter a valid abbreviation and edition year' using errcode='22023';end if;
 return clean;
end $$;
revoke all on function private.validate_named_translation_metadata(text,integer) from public,anon,authenticated,service_role;

-- Existing name operation owns permission, CAS and provenance. Both optional
-- values commit atomically and NULL explicitly clears. One revision increment.
create function private.commit_named_translation_metadata(p_project bigint,p_work bigint,p_edition_id bigint,p_name text,p_revision bigint,p_abbreviation text,p_edition_year integer)
returns bigint language plpgsql security definer set search_path='' as $$
declare clean text; eid bigint;
begin
 if p_revision is null then raise exception 'Edition revision required' using errcode='22023';end if;
 clean:=private.validate_named_translation_metadata(p_abbreviation,p_edition_year);
 eid:=private.commit_project_translation_name(p_project,p_work,p_edition_id,p_name,p_revision);
 update private.project_named_translation_editions set abbreviation=clean,edition_year=p_edition_year where id=eid and project_id=p_project and work_id=p_work;
 if not found then raise exception 'Edition unavailable' using errcode='40001';end if;
 return eid;
end $$;
revoke all on function private.commit_named_translation_metadata(bigint,bigint,bigint,text,bigint,text,integer) from public,anon,authenticated,service_role;
grant execute on function private.commit_named_translation_metadata(bigint,bigint,bigint,text,bigint,text,integer) to authenticated;

create function public.name_project_translation_metadata(p_project bigint,p_work bigint,p_edition_id bigint,p_name text,p_revision bigint,p_abbreviation text,p_edition_year integer)
returns bigint language sql security invoker set search_path='' as $$
 select private.commit_named_translation_metadata(p_project,p_work,p_edition_id,p_name,p_revision,p_abbreviation,p_edition_year)
$$;
revoke all on function public.name_project_translation_metadata(bigint,bigint,bigint,text,bigint,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.name_project_translation_metadata(bigint,bigint,bigint,text,bigint,text,integer) to authenticated;

-- First-name-only checked editor save. Existing RLS writer and category guard.
-- Metadata/CAS failure rolls back text, notes, lock and first name.
create function public.studio_save_named_translation_metadata_checked(
 p_project bigint,p_work bigint,p_name text,p_book text,p_chapter integer,p_verse bigint,p_body text,p_notes jsonb,
 p_edition text,p_expected_updated_at timestamptz,p_expected_notes jsonb,p_abbreviation text,p_edition_year integer
) returns bigint language plpgsql security invoker set search_path='' as $$
begin
 if not public.named_project_translations_available() or not private.has_project_permission(p_project,'edit_translation')
    or not public.has_current_legal_acceptance(auth.uid()) then
  raise exception 'Cannot edit this translation' using errcode='42501';end if;
 if not exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id
    join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
    where v.id=p_verse and b.work_id=p_work and b.slug=p_book and c.number=p_chapter and w.slug in ('tanakh','nt'))
 then raise exception 'Verse is not in selected category' using errcode='22023';end if;
 if p_body is null or p_name is null then raise exception 'Name the edited translation' using errcode='22023';end if;
 perform public.studio_save_translation_checked(p_project,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes);
 return private.commit_named_translation_metadata(p_project,p_work,null,p_name,0,p_abbreviation,p_edition_year);
end $$;
revoke all on function public.studio_save_named_translation_metadata_checked(bigint,bigint,text,text,integer,bigint,text,jsonb,text,timestamptz,jsonb,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_save_named_translation_metadata_checked(bigint,bigint,text,text,integer,bigint,text,jsonb,text,timestamptz,jsonb,text,integer) to authenticated;

-- Shared name, not metadata. The old anchor/revision/relationship guards and
-- family transaction remain unchanged.
create function public.studio_save_named_translation_family_metadata_checked(p_project bigint,p_work bigint,p_name text,p_anchor bigint,p_anchor_revision bigint,p_family bigint,p_family_revision bigint,p_book text,p_chapter integer,p_verse bigint,p_body text,p_notes jsonb,p_edition text,p_expected_updated_at timestamptz,p_expected_notes jsonb,p_abbreviation text,p_edition_year integer) returns bigint language plpgsql security invoker set search_path='' as $$
declare eid bigint; clean text;
begin
 if p_body is null then raise exception 'A saved edit is required' using errcode='22023';end if;
 clean:=private.translation_family_anchor_name(p_project,p_work,p_anchor,p_anchor_revision,p_family,p_family_revision,p_name);
 eid:=public.studio_save_named_translation_metadata_checked(p_project,p_work,clean,p_book,p_chapter,p_verse,p_body,p_notes,p_edition,p_expected_updated_at,p_expected_notes,p_abbreviation,p_edition_year);
 perform private.attach_project_translation_family(p_project,eid,1,p_anchor,p_anchor_revision,p_family,p_family_revision,clean);
 return eid;
end $$;
revoke all on function public.studio_save_named_translation_family_metadata_checked(bigint,bigint,text,bigint,bigint,bigint,bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_save_named_translation_family_metadata_checked(bigint,bigint,text,bigint,bigint,bigint,bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb,text,integer) to authenticated;

-- First-bulk-only wrapper around v2. Existing receipts and Undo unchanged;
-- the named edition and its explicit metadata survive wording Undo.
create function public.manuscript_replace_commit_named_v3(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text,p_book bigint,p_name text,p_changes jsonb,p_abbreviation text,p_edition_year integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare clean text; result jsonb; eid bigint;
begin
 if p_edition is not null or p_revision is distinct from 0::bigint or p_name is null then raise exception 'New translation metadata requires first save' using errcode='22023';end if;
 clean:=private.validate_named_translation_metadata(p_abbreviation,p_edition_year);
 result:=public.manuscript_replace_commit_v2(p_project,p_work,p_edition,p_revision,p_base,p_kind,p_book,p_name,p_changes);
 eid:=(result->>'editionId')::bigint;
 update private.project_named_translation_editions set abbreviation=clean,edition_year=p_edition_year where id=eid and project_id=p_project and work_id=p_work and revision=1;
 if not found then raise exception 'Edition unavailable' using errcode='40001';end if;
 return result;
end $$;
revoke all on function public.manuscript_replace_commit_named_v3(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_commit_named_v3(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb,text,integer) to authenticated;
commit;
