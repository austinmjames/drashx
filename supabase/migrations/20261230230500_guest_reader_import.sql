-- AUS-292: post-signup import only. Guests never write to Auth or Postgres.
-- Default off; the browser must explicitly confirm an owned, private destination.
begin;
create table private.guest_reader_import_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.guest_reader_import_controls default values;
create table private.guest_reader_import_receipts(
 actor_id uuid not null references auth.users(id) on delete cascade,
 draft_id uuid not null,
 project_id bigint not null references public.projects(id) on delete cascade,
 revision bigint not null check(revision>0),
 kind text not null check(kind in ('commentary','note')),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 primary key(actor_id,draft_id)
);
create index guest_reader_import_project_idx on private.guest_reader_import_receipts(project_id);
alter table private.guest_reader_import_controls enable row level security;
alter table private.guest_reader_import_receipts enable row level security;
revoke all on private.guest_reader_import_controls,private.guest_reader_import_receipts from public,anon,authenticated,service_role;

-- Public wrappers are invoker-only. The unexposed implementation requires
-- a confirmed non-anonymous account with current legal acceptance, actual
-- project ownership and add_commentary permission; no account id is supplied
-- by the client. Research notes go to the actor's PRIVATE notebook, never
-- the project manuscript, even when a project is selected for the flow.
create function private.guest_reader_import_allowed(p_project bigint) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.guest_reader_import_controls where singleton),false)
  and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
  and exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
  and coalesce(private.community_actor_allowed(),false)
  and exists(select 1 from public.projects p where p.id=p_project and p.owner_id=auth.uid())
  and coalesce(private.has_project_permission(p_project,'add_commentary'),false)
  and not exists(select 1 from private.project_publications s where s.project_id=p_project and s.published)
$$;
revoke all on function private.guest_reader_import_allowed(bigint) from public,anon,authenticated,service_role;
grant execute on function private.guest_reader_import_allowed(bigint) to authenticated;
create function public.guest_reader_import_available(p_project bigint) returns boolean
language sql stable security invoker set search_path='' as $$select private.guest_reader_import_allowed(p_project)$$;
revoke all on function public.guest_reader_import_available(bigint) from public,anon,authenticated,service_role;
grant execute on function public.guest_reader_import_available(bigint) to authenticated;

create function private.import_guest_reader_draft(p_project bigint,p_id uuid,p_revision bigint,p_kind text,p_book text,p_chapter integer,p_verse integer,p_end integer,p_title text,p_body text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior private.guest_reader_import_receipts%rowtype;
 v bigint; z bigint; chapter bigint; book_title text; reference_label text; fingerprint text; doc jsonb; result jsonb;
begin
 if not coalesce(private.guest_reader_import_allowed(p_project),false) then raise exception 'Guest import unavailable' using errcode='42501';end if;
 if p_id is null or p_revision is null or p_revision not between 1 and 9007199254740991
  or p_kind is null or p_kind not in ('note','commentary') or p_book is null or char_length(p_book)>64 or p_book !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  or p_chapter is null or p_chapter not between 1 and 9999 or p_verse is null or p_verse not between 1 and 9999 or p_end is null or p_end not between p_verse and 9999
  or p_title is null or char_length(p_title)>160 or p_body is null or char_length(p_body)>20000 or p_body !~ '[^[:space:]]'
  or (p_kind='commentary' and p_body ~ '\{\{fn:[0-9]+\}\}') then raise exception 'Invalid guest draft' using errcode='22023';end if;
 -- In a common order with project publication/scope updates, lock the exact
 -- project then recheck permissions. Concurrent retries are serialized by ID.
 perform 1 from public.projects p where p.id=p_project and p.owner_id=actor for no key update;
 if not found or not coalesce(private.guest_reader_import_allowed(p_project),false) then raise exception 'Guest import unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:guest-draft:'||actor||':'||p_id,0));
 fingerprint:=encode(sha256(convert_to(jsonb_build_array(p_revision,p_kind,p_book,p_chapter,p_verse,p_end,p_title,p_body)::text,'UTF8')),'hex');
 select * into prior from private.guest_reader_import_receipts r where r.actor_id=actor and r.draft_id=p_id;
 if found then
  if prior.project_id<>p_project or prior.revision<>p_revision or prior.kind<>p_kind or prior.fingerprint<>fingerprint then
   raise exception 'Draft already imported with different contents or destination' using errcode='40001';end if;
 else
  -- Use the canonical stored book/chapter/verse, not display numbering or
  -- alias guesses. Ambiguous duplicate books and split/gapped ranges fail.
  begin
   select ch.id,b.title,a.id,e.id into strict chapter,book_title,v,z
    from public.books b join public.chapters ch on ch.book_id=b.id
    join public.verses a on a.chapter_id=ch.id and a.number=p_verse and a.suffix=''
    join public.verses e on e.chapter_id=ch.id and e.number=p_end and e.suffix=''
    where b.slug=p_book and ch.number=p_chapter;
  exception when no_data_found or too_many_rows then raise exception 'Invalid canonical reference' using errcode='22023';end;
  if (select count(*) from public.verses m where m.chapter_id=chapter and m.number between p_verse and p_end)<>p_end-p_verse+1
   or exists(select 1 from public.verses m where m.chapter_id=chapter and m.number between p_verse and p_end and m.suffix<>'') then
   raise exception 'Invalid canonical range' using errcode='22023';end if;
  reference_label:=book_title||' '||p_chapter||':'||p_verse||case when p_end>p_verse then '-'||p_end else '' end;
  if p_kind='commentary' then
   -- Only plain text nodes, not HTML or client-supplied rich document JSON.
   select jsonb_build_object('type','doc','content',jsonb_agg(case when value='' then jsonb_build_object('type','paragraph') else jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',value))) end order by ord))
    into doc from regexp_split_to_table(p_body,E'\\n') with ordinality t(value,ord);
   if octet_length(doc::text)>150000 then raise exception 'Guest draft too complex' using errcode='22023';end if;
   perform public.studio_save_commentary(p_project,v,null,'note',p_title,p_body,doc,case when p_end>p_verse then z else null end,'[]'::jsonb);
  else
   result:=public.save_my_research_notebook_note(p_id,0,'Guest reader drafts',coalesce(nullif(btrim(p_title),''),reference_label),reference_label,p_body);
   if result is null then raise exception 'Private notebook draft conflicts' using errcode='40001';end if;
  end if;
  insert into private.guest_reader_import_receipts(actor_id,draft_id,project_id,revision,kind,fingerprint) values(actor,p_id,p_project,p_revision,p_kind,fingerprint);
 end if;
 -- No note text or reference in the receipt. A lost response is safe to retry.
 return jsonb_build_object('id',p_id,'revision',p_revision,'accountId',actor,'projectId',p_project,'kind',p_kind,'status','committed');
end $$;
revoke all on function private.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function private.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text) to authenticated;
create function public.import_guest_reader_draft(p_project bigint,p_id uuid,p_revision bigint,p_kind text,p_book text,p_chapter integer,p_verse integer,p_end integer,p_title text,p_body text) returns jsonb
language sql security invoker set search_path='' as $$select private.import_guest_reader_draft(p_project,p_id,p_revision,p_kind,p_book,p_chapter,p_verse,p_end,p_title,p_body)$$;
revoke all on function public.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.import_guest_reader_draft(bigint,uuid,bigint,text,text,integer,integer,integer,text,text) to authenticated;
commit;
