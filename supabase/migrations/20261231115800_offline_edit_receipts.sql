-- AUS-272: explicit, default-off offline synchronization for a conservative initial scope.
-- No background worker, provider, billing, publication or user-data migration.
begin;
set local lock_timeout='5s';
create table private.offline_edit_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.offline_edit_controls default values;
create table private.offline_edit_receipts(
 actor_id uuid not null references auth.users(id) on delete cascade,
 operation_id uuid not null,
 project_id bigint not null references public.projects(id) on delete cascade,
 target jsonb not null,
 draft_id uuid,
 base_revision text not null check(base_revision~'^sha256:[a-f0-9]{64}$'),
 payload_digest text not null check(payload_digest~'^sha256:[a-f0-9]{64}$'),
 new_revision text not null check(new_revision~'^sha256:[a-f0-9]{64}$'),
 result_entry_id bigint,
 created_at timestamptz not null default now(),
 primary key(actor_id,operation_id)
);
create unique index offline_edit_draft_once on private.offline_edit_receipts(actor_id,project_id,draft_id) where draft_id is not null;
create index offline_edit_receipts_project_idx on private.offline_edit_receipts(project_id);
alter table private.offline_edit_controls enable row level security;
alter table private.offline_edit_receipts enable row level security;
revoke all on private.offline_edit_controls,private.offline_edit_receipts from public,anon,authenticated,service_role;

create function private.offline_edit_allowed(p_project bigint) returns boolean language sql stable set search_path='' as $$
 select coalesce((select enabled from private.offline_edit_controls where singleton),false)
 and private.project_tools_on()
 and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and exists(select 1 from auth.users u where u.id=auth.uid() and coalesce(to_jsonb(u)->>'is_anonymous','false')<>'true')
 and coalesce(private.community_actor_allowed(),false)
 and coalesce(private.project_import_pro(p_project,auth.uid()),false)
 and private.effective_project_access(p_project) is not null
 and exists(select 1 from public.projects p join public.project_members m on m.project_id=p.id and m.user_id=auth.uid()
  where p.id=p_project and (m.role='owner')=(p.owner_id=auth.uid()))
 and not exists(select 1 from private.project_publications p where p.project_id=p_project and p.published)
$$;
create function private.offline_digest(p_value text) returns text language sql immutable set search_path='' as $$
 select 'sha256:'||encode(sha256(convert_to(p_value,'UTF8')),'hex')
$$;
create function private.offline_uuid(p_id uuid) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p_id::text~'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',false)
$$;
create function private.offline_target(p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if p_verse is null or p_verse not between 1 and 9007199254740991
  or not coalesce((p_kind='commentary' and p_edition is null and
   ((p_entry is null and private.offline_uuid(p_draft)) or (p_entry between 1 and 9007199254740991 and p_draft is null)))
   or (p_kind='translation' and p_entry is null and p_draft is null and p_edition between 1 and 9007199254740991),false)
 then raise exception 'Invalid offline target' using errcode='22023';end if;
 return jsonb_build_object('kind',p_kind,'verseId',p_verse,'entryId',p_entry,'editionId',p_edition,'draftId',p_draft);
end$$;
-- Plain text only for this narrow initial adapter; rich/linked documents
-- are refused rather than flattened. Marks, images and article links need
-- the normal editor's full document and link validation before offline support.
create function private.offline_plain_doc(p_body text) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('type','doc','content',jsonb_agg(
  case when value='' then jsonb_build_object('type','paragraph')
  else jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',value))) end order by ord))
 from regexp_split_to_table(p_body,E'\\n') with ordinality r(value,ord)
$$;
create function private.offline_validate_notes(p_notes jsonb,p_body text) returns void language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(p_notes) is distinct from 'array' or jsonb_array_length(p_notes)>100 then raise exception 'Invalid offline footnotes' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(p_notes) n where jsonb_typeof(n) is distinct from 'object'
  or not (n ? 'sort_order' and n ? 'body') or n-'sort_order'-'body'<>'{}'::jsonb
  or jsonb_typeof(n->'sort_order') is distinct from 'number' or n->>'sort_order' !~ '^[1-9][0-9]{0,3}$'
  or jsonb_typeof(n->'body') is distinct from 'string' or char_length(n->>'body') not between 1 and 12000
  or btrim(n->>'body')<>n->>'body' or n->>'body' !~ '[^[:space:]]')
  or (select count(distinct n->>'sort_order') from jsonb_array_elements(p_notes) n)<>jsonb_array_length(p_notes)
  or exists(select 1 from regexp_matches(p_body,'\{\{fn:([0-9]+)\}\}','g') m where not exists(select 1 from jsonb_array_elements(p_notes) n where n->>'sort_order'=m[1]))
 then raise exception 'Invalid or unresolved offline footnote' using errcode='22023';end if;
end$$;

-- Locks serialize offline sync against project owner/role changes, feature or
-- source switches, and new public project records. Keep existing studio lock
-- order at the verse and parent, then child footnotes before reading content.
create function private.offline_lock_scope(p_project bigint) returns void language plpgsql set search_path='' as $$
begin
 if not coalesce(private.offline_edit_allowed(p_project),false) then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 perform 1 from private.offline_edit_controls where singleton and enabled for share;
 if not found then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 perform 1 from private.project_tool_controls where singleton and enabled for share;
 if not found then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 perform 1 from public.projects where id=p_project for update;
 if not found then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 perform 1 from public.project_members where project_id=p_project and user_id=auth.uid() for share;
 if not found then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 perform 1 from auth.users where id=auth.uid() for share;
 perform 1 from private.project_publications where project_id=p_project for share;
 if not coalesce(private.offline_edit_allowed(p_project),false) then raise exception 'Offline sync unavailable' using errcode='42501';end if;
end$$;

-- Only actual author's commentary; editing somebody else's work requires
-- a separate online confirmation. Existing rich docs/active shares are held.
-- Existing named, standard-base, edited translation only; no implicit
-- first-edit naming, base changes, or rights-held edition creation.
create function private.offline_edit_state(p_project bigint,p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid,p_lock boolean)
returns jsonb language plpgsql set search_path='' as $$
declare target jsonb:=private.offline_target(p_kind,p_verse,p_entry,p_edition,p_draft);
 c public.commentaries%rowtype; t public.project_verse_translations%rowtype;
 e private.project_named_translation_editions%rowtype; s public.project_translation_settings%rowtype;
 target_work_id bigint; target_work_slug text; book_slug text; chapter_no integer; source_slug text; source_id bigint; fam jsonb; member jsonb;
 content jsonb; fingerprint jsonb; anchor jsonb; source_text jsonb;
begin
 if not coalesce(private.offline_edit_allowed(p_project),false) then raise exception 'Offline sync unavailable' using errcode='42501';end if;
 if p_lock then perform 1 from public.verses v where v.id=p_verse for share;end if;
 select b.work_id,w.slug,b.slug,ch.number,to_jsonb(v) into target_work_id,target_work_slug,book_slug,chapter_no,anchor
 from public.verses v join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id join public.works w on w.id=b.work_id
 where v.id=p_verse and v.suffix='';
 if target_work_id is null then raise exception 'Passage unavailable' using errcode='22023';end if;
 if p_kind='commentary' then
  if p_lock then perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||p_project||':'||p_verse,0));end if;
  if p_entry is null then
   if not coalesce(private.has_project_permission(p_project,'add_commentary'),false) or not coalesce(private.has_project_permission(p_project,'edit_commentary'),false) then raise exception 'Offline sync unavailable' using errcode='42501';end if;
   if exists(select 1 from private.offline_edit_receipts r where r.actor_id=auth.uid() and r.project_id=p_project and r.draft_id=p_draft) then
    raise exception 'Draft already imported' using errcode='40001';end if;
   content:=null; fingerprint:=jsonb_build_object('new',true);
  else
   if p_lock then
    select * into c from public.commentaries where id=p_entry and project_id=p_project and verse_id=p_verse for update;
    perform 1 from public.commentary_footnotes where commentary_id=p_entry order by id for update;
    perform 1 from private.work_publications where commentary_id=p_entry for share;
    perform 1 from private.work_link_shares where commentary_id=p_entry for share;
   else select * into c from public.commentaries where id=p_entry and project_id=p_project and verse_id=p_verse;end if;
   if c.id is null or c.author_id is distinct from auth.uid() or not coalesce(private.can_edit_verse_post(p_project,c.author_id),false)
    or not coalesce(private.has_project_permission(p_project,'edit_commentary'),false)
    or exists(select 1 from private.work_publications p where p.commentary_id=p_entry and p.status<>'withdrawn')
    or exists(select 1 from private.work_link_shares p where p.commentary_id=p_entry and p.state<>'withdrawn')
    or (c.body_doc is not null and c.body_doc is distinct from private.offline_plain_doc(c.body))
   then raise exception 'Offline commentary unavailable' using errcode='42501';end if;
   content:=private.project_entry_content('commentary',to_jsonb(c));
   fingerprint:=jsonb_build_object('row',to_jsonb(c),'content',content);
  end if;
 else
  if not coalesce(private.has_project_permission(p_project,'edit_translation'),false) or not public.named_project_translations_available() then
   raise exception 'Offline translation unavailable' using errcode='42501';end if;
  if p_lock then
   select * into t from public.project_verse_translations where project_id=p_project and verse_id=p_verse for update;
   perform 1 from public.project_verse_translation_footnotes where project_id=p_project and verse_id=p_verse order by sort_order for update;
   perform pg_advisory_xact_lock(hashtextextended('named-translation/'||p_project::text||'/'||target_work_id::text,0));
   select * into e from private.project_named_translation_editions where id=p_edition and project_id=p_project for share;
   select * into s from public.project_translation_settings where project_id=p_project for share;
   perform 1 from private.editable_translations where work_slug=target_work_slug for share;
   perform 1 from private.named_translation_controls where singleton for share;
   perform 1 from private.project_translation_family_members where edition_id=p_edition and project_id=p_project for share;
   perform 1 from private.project_translation_families f join private.project_translation_family_members m on m.family_id=f.id where m.edition_id=p_edition and m.project_id=p_project for share of f;
  else
   select * into t from public.project_verse_translations where project_id=p_project and verse_id=p_verse;
   select * into e from private.project_named_translation_editions where id=p_edition and project_id=p_project;
   select * into s from public.project_translation_settings where project_id=p_project;
  end if;
  source_slug:=private.editable_translation(target_work_slug);
  if p_lock then
   select id into source_id from public.translations where slug=source_slug
    and license~* '^(public[- ]domain|cc[- ]by[- ][0-9.]+)( .*)?$' and license!~* '(^|[^a-z])(nd|nc)([^a-z]|$)' for share;
  else
   select id into source_id from public.translations where slug=source_slug
    and license~* '^(public[- ]domain|cc[- ]by[- ][0-9.]+)( .*)?$' and license!~* '(^|[^a-z])(nd|nc)([^a-z]|$)';
  end if;
  if t.verse_id is null or not t.is_edited or t.base_edition<>'standard' or e.id is null or e.work_id<>target_work_id
   or e.base_edition<>'standard' or s.project_id is null or s.edition<>'standard' or s.locked_at is null
   or source_id is null or t.base_translation_id is distinct from source_id or not public.named_project_translations_available()
  then raise exception 'Offline translation unavailable' using errcode='42501';end if;
  if p_lock then select to_jsonb(vt) into source_text from public.verse_translations vt where vt.verse_id=p_verse and vt.translation_id=source_id for share;
  else select to_jsonb(vt) into source_text from public.verse_translations vt where vt.verse_id=p_verse and vt.translation_id=source_id;end if;
  if source_text is null then raise exception 'Offline translation source unavailable' using errcode='42501';end if;
  select to_jsonb(m),to_jsonb(f) into member,fam from private.project_translation_family_members m join private.project_translation_families f on f.id=m.family_id and f.project_id=m.project_id where m.edition_id=e.id and m.project_id=p_project;
  content:=private.project_entry_content('translation',to_jsonb(t));
  fingerprint:=jsonb_build_object('row',to_jsonb(t),'content',content,'edition',to_jsonb(e),'settings',to_jsonb(s),'familyMember',member,'family',fam,'source',source_slug,'sourceText',source_text);
 end if;
 return jsonb_build_object('target',target,'content',content,'baseRevision',
  private.offline_digest(jsonb_build_array(auth.uid(),p_project,target,anchor,fingerprint)::text));
end$$;

create function private.offline_snapshot(p_project bigint,p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select private.offline_edit_state(p_project,p_kind,p_verse,p_entry,p_edition,p_draft,false)
$$;
create function public.offline_edit_snapshot(p_project bigint,p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.offline_snapshot(p_project,p_kind,p_verse,p_entry,p_edition,p_draft)
$$;
-- Bounded read-only batching: keep the exact existing per-target guard and CAS
-- fingerprint, in order. Do not expose a denied target or partial source text.
-- The invoker gets no additional table or definer privileges.
create function public.offline_edit_snapshots(p_project bigint,p_targets jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare item jsonb; snapshot jsonb; result jsonb:='[]'::jsonb;
begin
 if jsonb_typeof(p_targets) is distinct from 'array' or jsonb_array_length(p_targets) not between 1 and 10
   or octet_length(p_targets::text)>5000 then raise exception 'Invalid offline targets' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_targets) loop
  if jsonb_typeof(item) is distinct from 'object' or not (item ?& array['kind','verseId','entryId','editionId','draftId'])
   or item-array['kind','verseId','entryId','editionId','draftId']<>'{}'::jsonb
   or jsonb_typeof(item->'kind') is distinct from 'string' or item->>'kind' not in ('commentary','translation')
   or jsonb_typeof(item->'verseId') is distinct from 'number' or coalesce(item->>'verseId','') !~ '^[1-9][0-9]{0,15}$'
   or (item->'entryId'<>'null'::jsonb and (jsonb_typeof(item->'entryId') is distinct from 'number' or coalesce(item->>'entryId','') !~ '^[1-9][0-9]{0,15}$'))
   or (item->'editionId'<>'null'::jsonb and (jsonb_typeof(item->'editionId') is distinct from 'number' or coalesce(item->>'editionId','') !~ '^[1-9][0-9]{0,15}$'))
   or (item->'draftId'<>'null'::jsonb and (jsonb_typeof(item->'draftId') is distinct from 'string' or coalesce(item->>'draftId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))
   then raise exception 'Invalid offline targets' using errcode='22023'; end if;
  begin
   snapshot:=public.offline_edit_snapshot(p_project,item->>'kind',(item->>'verseId')::bigint,
    (item->>'entryId')::bigint,(item->>'editionId')::bigint,(item->>'draftId')::uuid);
   -- Keep even a worst-case batch below the response budget; this content
   -- cannot be queued safely in the bounded offline vault, so use online.
   if snapshot is null or octet_length(snapshot::text)>500000 then snapshot:=jsonb_build_object('denied',true); end if;
  exception when insufficient_privilege then snapshot:=jsonb_build_object('denied',true);
  end;
  result:=result||jsonb_build_array(snapshot);
 end loop;
 return result;
end$$;
revoke all on function public.offline_edit_snapshots(bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.offline_edit_snapshots(bigint,jsonb) to authenticated;
create function private.offline_receipt(r private.offline_edit_receipts) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('operationId',r.operation_id,'target',r.target,'status','applied','baseRevision',r.base_revision,'payloadDigest',r.payload_digest,'newRevision',r.new_revision,'resultEntryId',r.result_entry_id)
$$;
create function private.offline_sync(p_project bigint,p_operation uuid,p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid,p_base text,p_payload text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target jsonb:=private.offline_target(p_kind,p_verse,p_entry,p_edition,p_draft);
 payload jsonb; fingerprint text; current_state jsonb; new_state jsonb; prior private.offline_edit_receipts%rowtype;
 result_id bigint; body text; notes jsonb; style text; title text; end_id bigint; doc jsonb;
 t public.project_verse_translations%rowtype; w bigint; b text; ch integer; previous_content jsonb;
begin
 if not private.offline_uuid(p_operation) or p_base is null or p_base!~'^sha256:[a-f0-9]{64}$'
  or p_payload is null or octet_length(p_payload) not between 2 and 160000 then raise exception 'Invalid offline operation' using errcode='22023';end if;
 perform private.offline_lock_scope(p_project);
 perform pg_advisory_xact_lock(hashtextextended('drashx:offline:'||actor||':'||p_operation,0));
 fingerprint:=private.offline_digest(p_payload);
 select * into prior from private.offline_edit_receipts where actor_id=actor and operation_id=p_operation;
 if found then
  if prior.project_id<>p_project or prior.target<>target or prior.base_revision<>p_base or prior.payload_digest<>fingerprint then
   raise exception 'Operation already used' using errcode='40001';end if;
  -- Current permissions and target restrictions still apply to old receipts.
  if p_kind='commentary' and p_entry is null then
   if not coalesce(private.has_project_permission(p_project,'add_commentary'),false) or not coalesce(private.has_project_permission(p_project,'edit_commentary'),false) then raise exception 'Offline sync unavailable' using errcode='42501';end if;
   perform private.offline_edit_state(p_project,p_kind,p_verse,prior.result_entry_id,null,null,true);
  else perform private.offline_edit_state(p_project,p_kind,p_verse,p_entry,p_edition,p_draft,true);end if;
  return private.offline_receipt(prior);
 end if;
 if p_draft is not null then perform pg_advisory_xact_lock(hashtextextended('drashx:offline-draft:'||actor||':'||p_project||':'||p_draft,0));end if;
 current_state:=private.offline_edit_state(p_project,p_kind,p_verse,p_entry,p_edition,p_draft,true);
 if current_state->>'baseRevision'<>p_base then
  return jsonb_build_object('operationId',p_operation,'target',target,'status','conflict','baseRevision',p_base,'payloadDigest',fingerprint);
 end if;
 begin payload:=p_payload::jsonb;exception when invalid_text_representation then raise exception 'Invalid offline payload' using errcode='22023';end;
 if jsonb_typeof(payload) is distinct from 'object' or jsonb_typeof(payload->'body') is distinct from 'string' then raise exception 'Invalid offline payload' using errcode='22023';end if;
 body:=payload->>'body'; notes:=payload->'notes';
 if char_length(btrim(body)) not between 1 and 20000 or body !~ '[^[:space:]]' then raise exception 'Invalid offline body' using errcode='22023';end if;
 perform private.offline_validate_notes(notes,body);
 if p_kind='commentary' then
  if not (payload ?& array['body','notes','style','title','end']) or payload-array['body','notes','style','title','end']<>'{}'::jsonb
   or jsonb_typeof(payload->'style') is distinct from 'string' or payload->>'style' not in ('lemma','note','callout')
   or jsonb_typeof(payload->'title') is distinct from 'string' or char_length(payload->>'title')>200 or btrim(payload->>'title')<>payload->>'title'
   or (payload->>'style'='callout' and payload->>'title' !~ '[^[:space:]]')
   or (payload->'end'<>'null'::jsonb and (jsonb_typeof(payload->'end') is distinct from 'number' or payload->>'end' !~ '^[1-9][0-9]{0,15}$'))
  then raise exception 'Invalid offline commentary' using errcode='22023';end if;
  style:=payload->>'style';title:=payload->>'title';end_id:=(payload->>'end')::bigint;doc:=private.offline_plain_doc(body);
  if end_id is not null and (end_id>9007199254740991 or not exists(select 1 from public.verses v join public.verses e on e.chapter_id=v.chapter_id where v.id=p_verse and e.id=end_id and e.suffix='' and e.number>v.number)) then
   raise exception 'Invalid offline range' using errcode='22023';end if;
  if octet_length(doc::text)>150000 then raise exception 'Offline commentary too complex' using errcode='22023';end if;
  -- Keep exact prior wording, including footnotes-only changes, before save.
  if p_entry is not null then
   previous_content:=current_state->'content';
   if (select r.content from private.project_revisions r where r.project_id=p_project and r.kind='commentary' and r.entity_id=p_entry order by r.id desc limit 1) is distinct from previous_content then
    perform private.add_project_revision(p_project,'commentary',p_entry,previous_content);end if;
  end if;
  result_id:=public.studio_save_commentary(p_project,p_verse,p_entry,style,title,body,doc,end_id,notes);
  delete from public.commentary_footnotes f where f.commentary_id=result_id and not exists(select 1 from jsonb_array_elements(notes) n where (n->>'sort_order')::int=f.sort_order);
  new_state:=private.offline_edit_state(p_project,p_kind,p_verse,result_id,null,null,false);
 else
  if not (payload ?& array['body','notes']) or payload-array['body','notes']<>'{}'::jsonb then raise exception 'Invalid offline translation' using errcode='22023';end if;
  select * into t from public.project_verse_translations where project_id=p_project and verse_id=p_verse;
  select b2.work_id,b2.slug,c.number into w,b,ch from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b2 on b2.id=c.book_id where v.id=p_verse;
  previous_content:=current_state->'content';
  if (select r.content from private.project_revisions r where r.project_id=p_project and r.kind='translation' and r.entity_id=p_verse order by r.id desc limit 1) is distinct from previous_content then
   perform private.add_project_revision(p_project,'translation',p_verse,previous_content);end if;
  perform public.studio_save_named_translation_checked(p_project,w,p_edition,null,b,ch,p_verse,body,notes,'standard',t.updated_at,previous_content->'notes');
  delete from public.project_verse_translation_footnotes f where f.project_id=p_project and f.verse_id=p_verse
   and not exists(select 1 from jsonb_array_elements(notes) n where (n->>'sort_order')::int=f.sort_order);
  new_state:=private.offline_edit_state(p_project,p_kind,p_verse,null,p_edition,null,false);
 end if;
 insert into private.offline_edit_receipts(actor_id,operation_id,project_id,target,draft_id,base_revision,payload_digest,new_revision,result_entry_id)
 values(actor,p_operation,p_project,target,p_draft,p_base,fingerprint,new_state->>'baseRevision',result_id) returning * into prior;
 return private.offline_receipt(prior);
end$$;
create function public.apply_offline_edit(p_project bigint,p_operation uuid,p_kind text,p_verse bigint,p_entry bigint,p_edition bigint,p_draft uuid,p_base text,p_payload text)
returns jsonb language sql security invoker set search_path='' as $$
 select private.offline_sync(p_project,p_operation,p_kind,p_verse,p_entry,p_edition,p_draft,p_base,p_payload)
$$;

revoke all on function private.offline_edit_allowed(bigint),private.offline_digest(text),private.offline_uuid(uuid),private.offline_target(text,bigint,bigint,bigint,uuid),
 private.offline_plain_doc(text),private.offline_validate_notes(jsonb,text),private.offline_lock_scope(bigint),private.offline_edit_state(bigint,text,bigint,bigint,bigint,uuid,boolean),
 private.offline_snapshot(bigint,text,bigint,bigint,bigint,uuid),private.offline_receipt(private.offline_edit_receipts),private.offline_sync(bigint,uuid,text,bigint,bigint,bigint,uuid,text,text),
 public.offline_edit_snapshot(bigint,text,bigint,bigint,bigint,uuid),public.apply_offline_edit(bigint,uuid,text,bigint,bigint,bigint,uuid,text,text)
 from public,anon,authenticated,service_role;
grant execute on function private.offline_snapshot(bigint,text,bigint,bigint,bigint,uuid),private.offline_sync(bigint,uuid,text,bigint,bigint,bigint,uuid,text,text),
 public.offline_edit_snapshot(bigint,text,bigint,bigint,bigint,uuid),public.apply_offline_edit(bigint,uuid,text,bigint,bigint,bigint,uuid,text,text) to authenticated;
commit;
