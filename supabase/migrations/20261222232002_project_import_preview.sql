-- #444 preview only. No mutation RPC is present; history is reserved for a later
-- atomic, idempotent commit and Undo package. Both the UI and DB default off.
begin;
create table private.project_import_controls(singleton boolean primary key default true check(singleton),preview_enabled boolean not null default false);
insert into private.project_import_controls values(true,false);
alter table private.project_import_controls enable row level security;
revoke all on private.project_import_controls from public,anon,authenticated,service_role;
create table private.project_import_source_history(
 project_id bigint not null references public.projects(id) on delete cascade,
 source_id text not null check(source_id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$'),
 kind text not null check(kind in ('commentary','translation')),
 verse_id bigint not null references public.verses(id) on delete restrict,
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 primary key(project_id,source_id)
);
alter table private.project_import_source_history enable row level security;
revoke all on private.project_import_source_history from public,anon,authenticated,service_role;
create function private.project_import_allowed(p_project bigint,p_kind text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and private.identity_card_actor_allowed()
 and public.has_current_legal_acceptance(auth.uid())
 and p_kind is not null and p_kind in ('commentary','translation')
 and coalesce((select preview_enabled from private.project_import_controls where singleton),false)
 and private.can_read(p_project)
 and private.has_project_permission(p_project,case when p_kind='commentary' then 'add_commentary' else 'edit_translation' end)
$$;
revoke all on function private.project_import_allowed(bigint,text) from public,anon,authenticated,service_role;
create function public.project_import_preview_available(p_project bigint) returns boolean
language sql stable security definer set search_path='' as $$
 select private.project_import_allowed(p_project,'commentary') or private.project_import_allowed(p_project,'translation')
$$;
revoke all on function public.project_import_preview_available(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_import_preview_available(bigint) to authenticated;

-- The project reader supports the whole canonical verse corpus (not obsolete
-- project_books selections). Exact canonical book/chapter only. Include split verses, so the validator
-- can reject ambiguous numeric addresses rather than silently choose one.
create function public.project_import_catalog(p_project bigint,p_kind text,p_chapters jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb; begin
 if not coalesce(private.project_import_allowed(p_project,p_kind),false) or jsonb_typeof(p_chapters) is distinct from 'array' or jsonb_array_length(p_chapters)>1600 then return null;end if;
 if exists(select 1 from jsonb_array_elements(p_chapters) x where jsonb_typeof(x)<>'object'
    or coalesce(x->>'book','') !~ '^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$' or coalesce(x->>'chapter','') !~ '^[1-9][0-9]{0,8}$') then return null;end if;
 with wanted as(select distinct book,chapter from jsonb_to_recordset(p_chapters) x(book text,chapter integer)),
 matches as(select b.osis_code book,c.number chapter,v.number verse,v.id
 from wanted x join public.books b on b.osis_code=x.book
 join public.works w on w.id=b.work_id and w.slug in ('tanakh','nt')
 join public.chapters c on c.book_id=b.id and c.number=x.chapter
 join public.verses v on v.chapter_id=c.id and v.number>0)
 select coalesce(jsonb_agg(to_jsonb(m) order by m.book,m.chapter,m.verse,m.id),'[]'::jsonb) into result from matches m;
 if jsonb_array_length(result)>35000 then return null;end if;
 return result;
end $$;
revoke all on function public.project_import_catalog(bigint,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.project_import_catalog(bigint,text,jsonb) to authenticated;

-- Bounded snapshot of only the parsed rows' real project verses and source IDs.
-- Never return unrestricted project text or let the client supply actor ID.
create function public.project_import_snapshot(p_project bigint,p_kind text,p_verses bigint[],p_sources text[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare actor uuid:=auth.uid();notes jsonb:='[]';translations jsonb:='[]';history jsonb:='[]'; size_bytes bigint;row_count bigint;begin
 if not coalesce(private.project_import_allowed(p_project,p_kind),false) or p_verses is null or cardinality(p_verses)>10000 or p_sources is null or cardinality(p_sources)>10000 then return null;end if;
 if exists(select 1 from unnest(p_verses) requested(id) where id is null or not exists(
  select 1 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id and w.slug in ('tanakh','nt') where v.id=requested.id and v.number>0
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
revoke all on function public.project_import_snapshot(bigint,text,bigint[],text[]) from public,anon,authenticated,service_role;
grant execute on function public.project_import_snapshot(bigint,text,bigint[],text[]) to authenticated;
commit;
