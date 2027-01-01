-- #677: Find & Replace reads the original American Standard Version text.
-- The ASV ships with the app, not in this database, and stays there: the app
-- finds the matching verses in its own copy and asks here only for the current
-- state of those verses. No scripture is imported and no source is changed.
-- Nothing here switches Find & Replace on. The deployed client keeps working:
-- the paged preview still returns saved ASV edits only.
begin;

-- A first ASV replacement may name a new translation, as the standard base can.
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
    and ((p_edition is null and p_revision=0 and e.id is null and p_kind='translation' and (p_base in ('standard','dxt-2026') or (p_base='asv-1901' and w.slug in ('tanakh','nt'))) and private.has_project_permission(p_project,'edit_translation'))
      or (p_edition is not null and e.id=p_edition and e.revision=p_revision and e.base_edition=p_base and s.locked_at is not null
          and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary'))))
    and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
      join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from p_base)
 )
$$;
revoke all on function private.replace_effective_scope_valid(bigint,bigint,bigint,bigint,text,text) from public,anon,authenticated,service_role;

-- Asked for exact verses, an unedited ASV verse is returned with a null body.
-- It is never filled from JPS or WEB. Pages without exact verses skip it.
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
  jsonb_build_object('body',case when t.is_edited then t.body when p_base='dxt-2026' then dxt.body when p_base='standard' then native.body end,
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
 and (t.is_edited or (p_base='standard' and native.body is not null and btrim(native.body)<>'') or (p_base='dxt-2026' and dxt.body is not null)
  or (p_base='asv-1901' and p_records is not null and w.slug in ('tanakh','nt')))
 order by v.id limit p_limit
$$;
revoke all on function private.replace_effective_translation_rows(bigint,bigint,text,bigint,bigint,bigint,integer,bigint[]) from public,anon,authenticated,service_role;

-- The unedited ASV wording comes from the app, so only its shape is checked.
-- Everything stored (edits, notes, provenance) must still match exactly, and
-- whoever sends it may already write any wording in this translation.
create or replace function private.replace_effective_translation_batch(p_project bigint,p_work bigint,p_base text,p_book bigint,p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ids bigint[]; n int; existing int; valid int; affected int; audit jsonb;
begin
 if auth.uid() is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false) then raise exception 'Cannot edit this translation' using errcode='42501';end if;
 select array_agg((x->>'id')::bigint order by (x->>'id')::bigint),count(*) into ids,n from jsonb_array_elements(p_changes) x;
 if n=0 then return '[]'::jsonb;end if;
 perform 1 from public.project_verse_translations t where t.project_id=p_project and t.verse_id=any(ids) order by t.verse_id for update;
 select count(*) into valid from jsonb_array_elements(p_changes) x
 join private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,null,null,null,ids) r on r.id=(x->>'id')::bigint
 where ((r.record=x->'before' and jsonb_typeof(r.record->'body')='string') or (p_base='asv-1901' and r.record->'body'='null'::jsonb and r.record-'body'=(x->'before')-'body'
   and jsonb_typeof(x->'before'->'body')='string' and char_length(btrim(x->'before'->>'body')) between 1 and 20000))
 and jsonb_typeof(x->'after')='object'
 and ((x->'after')-'body')=((x->'before')-'body') and x->'after' is distinct from x->'before'
 and jsonb_typeof(x->'after'->'body')='string' and char_length(btrim(x->'after'->>'body')) between 1 and 20000
 and private.replace_protected(x->'before'->>'body') is not distinct from private.replace_protected(x->'after'->>'body');
 if valid<>n then raise exception 'Translation changed or replacement text invalid. Preview again.' using errcode='40001';end if;
 select count(*) into existing from jsonb_array_elements(p_changes) x where x->'before'->'_stored'<>'null'::jsonb;
 update public.project_verse_translations t set body=x->'after'->>'body',is_edited=true,
  base_translation_id=(x->'before'->>'base_translation_id')::bigint,base_edition=p_base,
  updated_by=case when t.is_edited then t.updated_by else auth.uid() end,updated_at=clock_timestamp()
 from jsonb_array_elements(p_changes) x
 where t.project_id=p_project and t.verse_id=(x->>'id')::bigint and x->'before'->'_stored'<>'null'::jsonb
 and to_jsonb(t)=x->'before'->'_stored';
 get diagnostics affected=row_count;
 if affected<>existing then raise exception 'Translation changed. Preview again.' using errcode='40001';end if;
 insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition)
 select p_project,(x->>'id')::bigint,x->'after'->>'body',(x->'before'->>'base_translation_id')::bigint,auth.uid(),true,p_base
 from jsonb_array_elements(p_changes) x where x->'before'->'_stored'='null'::jsonb
 on conflict(project_id,verse_id) do nothing;
 get diagnostics affected=row_count;
 if affected<>n-existing then raise exception 'Translation changed. Preview again.' using errcode='40001';end if;
 -- An already manual edit stays manual. Unedited/absent rows become bulk-only.
 insert into private.project_bulk_translation_only(project_id,verse_id)
 select p_project,(x->>'id')::bigint from jsonb_array_elements(p_changes) x
 where x->'before'->'_stored'='null'::jsonb or (x->'before'->'_stored'->>'is_edited')::boolean=false
 on conflict do nothing;
 select count(*),coalesce(jsonb_agg(jsonb_build_object('kind','translation','id',x->'id','before',x->'before','after',r.record) order by r.id),'[]'::jsonb)
 into valid,audit from jsonb_array_elements(p_changes) x
 join private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,null,null,null,ids) r on r.id=(x->>'id')::bigint
 where r.record->'body'=x->'after'->'body' and r.record->'_notes'=x->'before'->'_notes';
 if valid<>n then raise exception 'Translation changed. Preview again.' using errcode='40001';end if;
 return audit;
end $$;
revoke all on function private.replace_effective_translation_batch(bigint,bigint,text,bigint,jsonb) from public,anon,authenticated,service_role;

create function public.manuscript_replace_asv_rows(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_book bigint,p_osis text[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ids bigint[]; found_rows jsonb;
begin
 if not coalesce(private.replace_effective_scope_valid(p_project,p_work,p_edition,p_revision,'asv-1901','translation'),false)
   or not coalesce(private.has_project_permission(p_project,'edit_translation'),false)
   or (p_book is not null and not exists(select 1 from public.books where id=p_book and work_id=p_work))
   or p_osis is null or cardinality(p_osis)>500 or array_position(p_osis,null) is not null
 then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 select coalesce(array_agg(v.id),'{}'::bigint[]) into ids from public.verses v
 join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
 where v.osis_id=any(p_osis) and b.work_id=p_work and (p_book is null or b.id=p_book);
 if cardinality(ids)<>(select count(distinct x) from unnest(p_osis) x) then
  raise exception 'A verse is not in this translation' using errcode='22023';end if;
 -- Edited verses are left out: the paged preview already returns them.
 select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('osis',v.osis_id) order by r.id),'[]'::jsonb) into found_rows
 from private.replace_effective_translation_rows(p_project,p_work,'asv-1901',p_book,null,null,null,ids) r
 join public.verses v on v.id=r.id where r.record->'body'='null'::jsonb;
 return found_rows;
end $$;
revoke all on function public.manuscript_replace_asv_rows(bigint,bigint,bigint,bigint,bigint,text[]) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_asv_rows(bigint,bigint,bigint,bigint,bigint,text[]) to authenticated;

commit;
