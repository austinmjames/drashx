-- #671: effective standard text, bounded review, and first bulk edit.
-- Versioned RPCs leave the previous deployed client working during migration.
begin;
alter table private.manuscript_replace_batches add column batch_version smallint not null default 1 check(batch_version in (1,2));

-- Existing is_edited continues to mean an effective override. A separate
-- private marker suppresses the reader's manual-edit indication only for
-- overrides created solely by bulk replacement. The FK cleans up deletes.
create table private.project_bulk_translation_only(
 project_id bigint not null,
 verse_id bigint not null,
 primary key(project_id,verse_id),
 foreign key(project_id,verse_id) references public.project_verse_translations(project_id,verse_id) on delete cascade
);
alter table private.project_bulk_translation_only enable row level security;
revoke all on private.project_bulk_translation_only from public,anon,authenticated,service_role;

create function private.clear_bulk_translation_only(p_project bigint,p_verse bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false)
 then raise exception 'Cannot edit this translation' using errcode='42501';end if;
 delete from private.project_bulk_translation_only where project_id=p_project and verse_id=p_verse;
end $$;
revoke all on function private.clear_bulk_translation_only(bigint,bigint) from public,anon,authenticated,service_role;
grant execute on function private.clear_bulk_translation_only(bigint,bigint) to authenticated;

create function public.project_bulk_translation_verses(p_project bigint,p_verses bigint[])
returns bigint[] language sql stable security definer set search_path='' as $$
 select case when auth.uid() is not null and private.can_read(p_project) and cardinality(p_verses) between 0 and 500
 then coalesce((select array_agg(verse_id order by verse_id) from private.project_bulk_translation_only
  where project_id=p_project and verse_id=any(p_verses)),'{}'::bigint[]) end
$$;
revoke all on function public.project_bulk_translation_verses(bigint,bigint[]) from public,anon,authenticated,service_role;
grant execute on function public.project_bulk_translation_verses(bigint,bigint[]) to authenticated;


create function private.replace_effective_scope_valid(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.manuscript_replace_available() and private.can_read(p_project)
 and p_kind in ('all','translation','commentary','article') and p_base in ('standard','asv-1901')
 and exists (
  select 1 from public.works w
   left join public.project_translation_settings s on s.project_id=p_project
   left join private.project_named_translation_editions e on e.project_id=p_project and e.work_id=w.id
  where w.id=p_work and w.slug in ('tanakh','nt') and coalesce(s.edition,'standard')=p_base
    and ((p_edition is null and p_revision=0 and e.id is null and p_kind='translation' and p_base='standard' and private.has_project_permission(p_project,'edit_translation'))
      or (p_edition is not null and e.id=p_edition and e.revision=p_revision and e.base_edition=p_base and s.locked_at is not null
          and (private.can_edit(p_project) or private.has_project_permission(p_project,'edit_translation') or private.has_project_permission(p_project,'edit_commentary'))))
    and not exists(select 1 from public.project_verse_translations t join public.verses v on v.id=t.verse_id
      join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
      where t.project_id=p_project and b.work_id=p_work and t.is_edited and t.base_edition is distinct from p_base)
 )
$$;
revoke all on function private.replace_effective_scope_valid(bigint,bigint,bigint,bigint,text,text) from public,anon,authenticated,service_role;

-- The existing base selector maps standard NT to WEB, standard Tanakh to JPS.
-- ASV is bundled in the reader, not in this DB. Its existing saved edits remain
-- searchable, but no unedited ASV verse may be silently substituted with WEB/JPS.
-- Keep exact stored metadata separate from effective body (an unedited stored
-- row may contain a stale seed). Notes are revision guards, never search input.
create function private.replace_effective_translation_rows(p_project bigint,p_work bigint,p_base text,p_book bigint,p_after bigint,p_record bigint,p_limit integer default null,p_records bigint[] default null)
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
 left join public.translations standard on standard.slug=case w.slug when 'tanakh' then 'jps-1917' when 'nt' then 'web' end
 left join public.verse_translations native on native.verse_id=v.id and native.translation_id=standard.id
 left join public.project_verse_translations t on t.verse_id=v.id and t.project_id=p_project
 left join private.project_bulk_translation_only bulk on bulk.project_id=p_project and bulk.verse_id=v.id
 where b.work_id=p_work and w.slug in ('tanakh','nt') and private.has_project_permission(p_project,'edit_translation')
 and (p_book is null or b.id=p_book) and (p_after is null or v.id>p_after) and (p_record is null or v.id=p_record) and (p_records is null or v.id=any(p_records))
 and (t.is_edited or (p_base='standard' and native.body is not null and btrim(native.body)<>''))
 order by v.id limit p_limit
$$;
revoke all on function private.replace_effective_translation_rows(bigint,bigint,text,bigint,bigint,bigint,integer,bigint[]) from public,anon,authenticated,service_role;

-- Page one kind at a time in stable (kind,id) order. The server performs the
-- existing exact Unicode/grapheme matching over every page; SQL never guesses
-- case-folding or hides a match behind a pre-filter row limit.
create function public.manuscript_replace_preview_page_v2(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text,p_book bigint,p_after bigint default null,p_limit integer default 600)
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
  join public.translations t on t.slug=case w.slug when 'tanakh' then 'jps-1917' when 'nt' then 'web' end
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

-- Lock existing targets in deterministic order, validate every exact effective
-- snapshot against the authorized project/native edition, then update/insert
-- in sets. The row-count checks reject a concurrent first writer, not upsert
-- over an unseen user edit. All changes occur inside the single RPC transaction.
create function private.replace_effective_translation_batch(p_project bigint,p_work bigint,p_base text,p_book bigint,p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ids bigint[]; n int; existing int; valid int; affected int; audit jsonb;
begin
 if auth.uid() is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false) then raise exception 'Cannot edit this translation' using errcode='42501';end if;
 select array_agg((x->>'id')::bigint order by (x->>'id')::bigint),count(*) into ids,n from jsonb_array_elements(p_changes) x;
 if n=0 then return '[]'::jsonb;end if;
 perform 1 from public.project_verse_translations t where t.project_id=p_project and t.verse_id=any(ids) order by t.verse_id for update;
 select count(*) into valid from jsonb_array_elements(p_changes) x
 join private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,null,null,null,ids) r on r.id=(x->>'id')::bigint
 where r.record=x->'before' and jsonb_typeof(x->'after')='object'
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

-- An unnamed edition is created only AFTER at least one successful text
-- write, by the same naming/locking routine used by the verse editor. Name or
-- scope races roll the entire transaction back, including the base lock.
create function public.manuscript_replace_commit_v2(p_project bigint,p_work bigint,p_edition bigint,p_revision bigint,p_base text,p_kind text,p_book bigint,p_name text,p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; result jsonb; audit jsonb; other_audit jsonb[]:='{}'::jsonb[]; translation_changes jsonb; answer uuid; n int; edition bigint:=p_edition;
begin
 if not coalesce(private.replace_effective_scope_valid(p_project,p_work,p_edition,p_revision,p_base,p_kind),false)
   or (p_book is not null and not exists(select 1 from public.books where id=p_book and work_id=p_work))
 then raise exception 'Replacement scope unavailable' using errcode='42501';end if;
 if (p_edition is null and private.clean_named_translation(p_name) is null) or (p_edition is not null and p_name is not null)
 then raise exception 'Name the new translation' using errcode='22023';end if;
 if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 2000 or octet_length(p_changes::text)>8000000
 then raise exception 'Invalid replacement batch' using errcode='22023';end if;
 select count(distinct (x->>'kind',x->>'id')) into n from jsonb_array_elements(p_changes) x;
 if n<>jsonb_array_length(p_changes) then raise exception 'Duplicate replacement record' using errcode='22023';end if;
 if p_edition is not null then
  perform 1 from private.project_named_translation_editions where id=p_edition and project_id=p_project and work_id=p_work and revision=p_revision for update;
  if not found then raise exception 'Translation edition changed. Preview again.' using errcode='40001';end if;
 end if;
 if exists(select 1 from jsonb_array_elements(p_changes) x where x->>'kind' is null or x->>'kind' not in ('translation','commentary','article')
   or (p_kind<>'all' and x->>'kind'<>p_kind) or (x->>'id') is null or (x->>'id')::bigint<1)
 then raise exception 'Replacement record outside scope' using errcode='40001';end if;
 select coalesce(jsonb_agg(x),'[]'::jsonb) into translation_changes from jsonb_array_elements(p_changes) x where x->>'kind'='translation';
 audit:=case when jsonb_array_length(translation_changes)>0 then private.replace_effective_translation_batch(p_project,p_work,p_base,p_book,translation_changes) else '[]'::jsonb end;
 for item in select x from jsonb_array_elements(p_changes) x where x->>'kind'<>'translation' order by x->>'kind',(x->>'id')::bigint loop
  if not exists(select 1 from private.replace_rows(p_project,p_work,p_edition,item->>'kind',p_book,(item->>'id')::bigint)) then raise exception 'Replacement record outside scope' using errcode='40001';end if;
  result:=private.replace_write_row(p_project,p_work,p_edition,item->>'kind',(item->>'id')::bigint,item->'before',item->'after');
  other_audit:=array_append(other_audit,jsonb_build_object('kind',item->>'kind','id',item->'id','before',item->'before','after',result));
 end loop;
 if not coalesce(private.replace_effective_scope_valid(p_project,p_work,p_edition,p_revision,p_base,p_kind),false) then raise exception 'Replacement scope changed' using errcode='40001';end if;
 if edition is null then edition:=private.commit_project_translation_name(p_project,p_work,null,p_name,0);end if;
 insert into private.manuscript_replace_batches(actor,project_id,work_id,edition_id,scope,book_id,changes,batch_version)
 values(auth.uid(),p_project,p_work,edition,p_kind,p_book,audit||to_jsonb(other_audit),2) returning id into answer;
 return jsonb_build_object('batch',answer,'editionId',edition);
end $$;
revoke all on function public.manuscript_replace_commit_v2(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_commit_v2(bigint,bigint,bigint,bigint,text,text,bigint,text,jsonb) to authenticated;

-- Undo uses the actual batch snapshot, never caller-supplied text. New
-- overrides reset to unedited (the normal verse reset) rather than deleting
-- the row and its revision history. Restore prior manual/bulk provenance.
create function private.replace_effective_translation_restore_batch(p_project bigint,p_work bigint,p_base text,p_book bigint,p_changes jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare ids bigint[]; n int; valid int; affected int;
begin
 if auth.uid() is null or not coalesce(private.has_project_permission(p_project,'edit_translation'),false) then raise exception 'Cannot edit this translation' using errcode='42501';end if;
 select array_agg((x->>'id')::bigint order by (x->>'id')::bigint),count(*) into ids,n from jsonb_array_elements(p_changes) x;
 perform 1 from public.project_verse_translations t where t.project_id=p_project and t.verse_id=any(ids) order by t.verse_id for update;
 select count(*) into valid from jsonb_array_elements(p_changes) x
 join private.replace_effective_translation_rows(p_project,p_work,p_base,p_book,null,null,null,ids) r on r.id=(x->>'id')::bigint
 where r.record=x->'after';
 if valid<>n then raise exception 'Translation changed. Undo unavailable.' using errcode='40001';end if;
 update public.project_verse_translations t set
 body=case when x->'before'->'_stored'='null'::jsonb then x->'before'->>'body' else x->'before'->'_stored'->>'body' end,
 is_edited=coalesce((x->'before'->'_stored'->>'is_edited')::boolean,false),
 base_translation_id=case when x->'before'->'_stored'='null'::jsonb then t.base_translation_id else (x->'before'->'_stored'->>'base_translation_id')::bigint end,
 base_edition=case when x->'before'->'_stored'='null'::jsonb then t.base_edition else x->'before'->'_stored'->>'base_edition' end,
 updated_by=case when x->'before'->'_stored'='null'::jsonb then t.updated_by else (x->'before'->'_stored'->>'updated_by')::uuid end,
 updated_at=clock_timestamp()
 from jsonb_array_elements(p_changes) x
 where t.project_id=p_project and t.verse_id=(x->>'id')::bigint and to_jsonb(t)=x->'after'->'_stored';
 get diagnostics affected=row_count;
 if affected<>n then raise exception 'Translation changed. Undo unavailable.' using errcode='40001';end if;
 delete from private.project_bulk_translation_only m using jsonb_array_elements(p_changes) x
 where m.project_id=p_project and m.verse_id=(x->>'id')::bigint and not coalesce((x->'before'->>'_bulkOnly')::boolean,false);
 insert into private.project_bulk_translation_only(project_id,verse_id)
 select p_project,(x->>'id')::bigint from jsonb_array_elements(p_changes) x
 where (x->'before'->>'_bulkOnly')::boolean=true on conflict do nothing;
end $$;
revoke all on function private.replace_effective_translation_restore_batch(bigint,bigint,text,bigint,jsonb) from public,anon,authenticated,service_role;

create function public.manuscript_replace_undo_v2(p_project bigint,p_work bigint,p_edition bigint,p_batch uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare batch private.manuscript_replace_batches; item jsonb; desired jsonb; fields text[]; base text; rev bigint; translation_changes jsonb;
begin
 if auth.uid() is null then raise exception 'Undo unavailable' using errcode='42501';end if;
 select * into batch from private.manuscript_replace_batches where id=p_batch and actor=auth.uid() and project_id=p_project and work_id=p_work and edition_id=p_edition and undone_at is null for update;
 if not found then raise exception 'Undo unavailable' using errcode='42501';end if;
 if batch.batch_version=1 then return public.manuscript_replace_undo(p_project,p_work,p_edition,p_batch);end if;
 select e.base_edition,e.revision into base,rev from private.project_named_translation_editions e
 where e.id=p_edition and e.project_id=p_project and e.work_id=p_work for update;
 if not coalesce(private.replace_effective_scope_valid(p_project,p_work,p_edition,rev,base,batch.scope),false)
 then raise exception 'Undo unavailable' using errcode='42501';end if;
 select coalesce(jsonb_agg(x),'[]'::jsonb) into translation_changes from jsonb_array_elements(batch.changes) x where x->>'kind'='translation';
 if jsonb_array_length(translation_changes)>0 then perform private.replace_effective_translation_restore_batch(p_project,p_work,base,batch.book_id,translation_changes);end if;
 for item in select x from jsonb_array_elements(batch.changes) x where x->>'kind'<>'translation' order by x->>'kind',(x->>'id')::bigint loop
  fields:=case item->>'kind' when 'commentary' then array['body','title','lemma','body_doc'] else array['body','title','body_doc'] end;
  select ((item->'after')-fields)||coalesce(jsonb_object_agg(k,item->'before'->k),'{}'::jsonb) into desired from unnest(fields) k;
  perform private.replace_write_row(p_project,p_work,p_edition,item->>'kind',(item->>'id')::bigint,item->'after',desired);
 end loop;
 update private.manuscript_replace_batches set undone_at=now() where id=p_batch;
 return true;
end $$;
revoke all on function public.manuscript_replace_undo_v2(bigint,bigint,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.manuscript_replace_undo_v2(bigint,bigint,bigint,uuid) to authenticated;
-- A deliberate individual verse save (including the legacy entrypoint)
-- clears bulk-only provenance only after the translation write succeeds.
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
  left join public.translations standard on standard.slug=case work.slug when 'tanakh' then 'jps-1917' when 'nt' then 'web' end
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
create or replace function public.save_project_english(
  p_project_id bigint, p_book_slug text, p_chapter integer, p_verse_id bigint, p_body text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not private.has_project_permission(p_project_id,'edit_translation') then
    raise exception 'Cannot edit this project' using errcode = '42501';
  end if;
  if p_body is not null and p_body !~ '[^[:space:]]' then
    raise exception 'Translation cannot be blank' using errcode = '22023';
  end if;
  insert into public.project_verse_translations
    (project_id, verse_id, body, base_translation_id, updated_by, is_edited)
  select p_project_id, v.id, coalesce(p_body, t.body, ''), w.translation_id,
    (select auth.uid()), p_body is not null
  from public.books b
  join public.chapters c on c.book_id = b.id
  join public.verses v on v.chapter_id = c.id
  left join public.work_base_translations w on w.work_id = b.work_id
  left join public.verse_translations t on t.verse_id = v.id and t.translation_id = w.translation_id
  where b.slug = p_book_slug
    and c.number = p_chapter and v.id = p_verse_id
  on conflict (project_id, verse_id) do update
    set body = excluded.body, base_translation_id = excluded.base_translation_id,
      updated_by = excluded.updated_by, is_edited = excluded.is_edited;
  if not found then
    raise exception 'Verse is not in this chapter' using errcode = '22023';
  end if;
  perform private.clear_bulk_translation_only(p_project_id,p_verse_id);
end;
$$;
commit;
