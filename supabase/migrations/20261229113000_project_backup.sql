-- #194: owner-only signed project draft archive; no public sharing or source mutation.
-- Activation is a separate release decision. Private research, messages and account
-- metadata are never included. Restoration creates a new private project only.
begin;
create table private.project_backup_controls(singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 signing_key bytea not null default (uuid_send(gen_random_uuid())||uuid_send(gen_random_uuid())) check(octet_length(signing_key)=32));
insert into private.project_backup_controls default values;
alter table private.project_backup_controls enable row level security;
revoke all on private.project_backup_controls from public,anon,authenticated,service_role;

-- Fixed explicit column list; future schema additions are NOT automatically exported.
create function private.project_backup_spec()
returns table(seq integer, schema_name text, relation_name text, fields text, id_mode text, condition text)
language sql immutable set search_path='' as $$ values
  (1,'public','project_books','book_id','',''),
  (2,'public','project_translation_settings','edition,locked_at','',''),
  (3,'public','project_verse_numbering','numbering','',''),
  (4,'public','project_browse_traditions','tradition','',''),
  (5,'public','project_badges','shape,fill,symbol,ink,letter,icon_config','',''),
  (6,'public','project_icons','shape,frame,accent,fill,symbol,letter','',''),
  (7,'public','project_verse_translations','verse_id,body,base_translation_id,updated_by,updated_at,is_edited,base_edition','','is_edited'),
  (8,'public','project_verse_translation_footnotes','verse_id,sort_order,body','',''),
  (9,'public','book_introductions','book_id,title,body,updated_by,updated_at,body_doc','',''),
  (10,'public','chapter_introductions','chapter_id,body,updated_by,updated_at,body_doc','',''),
  (11,'public','project_introductions','body,body_doc','',''),
  (12,'public','parashah_introductions','section_id,body,body_doc','',''),
  (13,'public','commentaries','verse_id,author_id,sort_order,kind,lemma,title,body,created_at,updated_at,body_doc,end_verse_id','id',''),
  (14,'public','commentary_footnotes','commentary_id,sort_order,body','child',''),
  (15,'public','chapter_intro_articles','scope,book_id,chapter_id,section_id,title,body,body_doc,position,hide_title,credit_author_id,created_at,updated_at','id',''),
  (16,'public','articles','author_id,title,sort_order,body,created_at,updated_at','id',''),
  (17,'public','article_footnotes','article_id,sort_order,body','child',''),
  (18,'private','project_section_starts','section_id','',''),
  (19,'private','project_section_translations','section_id,language_code,body,updated_by,revision,updated_at','',''),
  (20,'private','project_documents','kind,item_key,body,revision,updated_at,updated_by','',''),
  (21,'private','project_maps','title,document,revision,updated_at','id',''),
  (22,'private','project_timelines','title,events,revision,updated_at','id',''),
  (23,'private','project_languages','tag,created_at,created_by','',''),
  (24,'private','project_language_verses','tag,verse_id,body,revision,updated_at,updated_by','',''),
  (25,'private','project_back_translations','tag,verse_id,body,source,revision,updated_at,updated_by','',''),
  (26,'private','project_named_translation_editions','work_id,display_name,base_edition,revision,updated_at,abbreviation,edition_year','id',''),
  (27,'private','project_translation_families','display_name,revision','id',''),
  (28,'private','project_translation_family_members','edition_id,family_id','mapped','')
$$;
revoke all on function private.project_backup_spec() from public,anon,authenticated,service_role;

create function public.project_backup_available() returns boolean
language sql stable security definer set search_path='' as $$
 select private.identity_card_actor_allowed() and public.has_current_legal_acceptance(auth.uid())
 and coalesce((select enabled from private.project_backup_controls where singleton),false)
$$;
revoke all on function public.project_backup_available() from public,anon,authenticated,service_role;
grant execute on function public.project_backup_available() to authenticated;

-- RFC 2104 HMAC-SHA256 using PostgreSQL's built-in sha256 (no new extension).
create function private.project_backup_mac(p_key bytea,p_message bytea) returns bytea
language plpgsql immutable strict set search_path='' as $$
declare k bytea:=p_key; innerpad bytea; outerpad bytea; i integer;
begin
 if octet_length(k)>64 then k:=sha256(k);end if;
 k:=k||decode(repeat('00',64-octet_length(k)),'hex');
 innerpad:=k;outerpad:=k;
 for i in 0..63 loop
  innerpad:=set_byte(innerpad,i,get_byte(k,i)#54);
  outerpad:=set_byte(outerpad,i,get_byte(k,i)#92);
 end loop;
 return sha256(outerpad||sha256(innerpad||p_message));
end $$;
revoke all on function private.project_backup_mac(bytea,bytea) from public,anon,authenticated,service_role;
create function private.project_backup_signature_matches(p_expected text,p_provided text) returns boolean
language plpgsql immutable set search_path='' as $$
declare a bytea; b bytea; mismatch int:=0; i int;
begin
 if p_expected is null or coalesce(p_provided,'') !~ '^[a-f0-9]{64}$' then return false;end if;
 a:=decode(p_expected,'hex');b:=decode(p_provided,'hex');
 for i in 0..31 loop mismatch:=mismatch|(get_byte(a,i)#get_byte(b,i));end loop;
 return mismatch=0;
end $$;
revoke all on function private.project_backup_signature_matches(text,text) from public,anon,authenticated,service_role;


-- Stable references and their public source fingerprints. Do not export stock
-- Scripture bodies, even when the user's project contains seeded copies.
create function private.project_backup_catalog(p_rows jsonb) returns text
language sql stable security definer set search_path='' as $$
 with entries as (select r from jsonb_each(p_rows) q cross join lateral jsonb_array_elements(q.value) r),
 refs as (
  select 'verse' kind,(r->>'verse_id')::bigint id from entries where r->>'verse_id' is not null
  union select 'verse',(r->>'end_verse_id')::bigint from entries where r->>'end_verse_id' is not null
  union select 'book',(r->>'book_id')::bigint from entries where r->>'book_id' is not null
  union select 'chapter',(r->>'chapter_id')::bigint from entries where r->>'chapter_id' is not null
  union select 'section',(r->>'section_id')::bigint from entries where r->>'section_id' is not null
  union select 'work',(r->>'work_id')::bigint from entries where r->>'work_id' is not null
  union select 'translation',(r->>'base_translation_id')::bigint from entries where r->>'base_translation_id' is not null
 ), joined as (
 select r.kind,r.id,case r.kind
  when 'verse' then (select jsonb_build_array(v.osis_id,c.number,b.slug,w.slug,v.original_text,v.omitted_in_base)
    from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where v.id=r.id)
  when 'chapter' then (select jsonb_build_array(c.number,b.slug,w.slug) from public.chapters c join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where c.id=r.id)
  when 'book' then (select jsonb_build_array(b.slug,b.osis_code,w.slug) from public.books b join public.works w on w.id=b.work_id where b.id=r.id)
  when 'section' then (select jsonb_build_array(s.slug,s.parent_id,s.kind,w.slug) from public.sections s join public.works w on w.id=s.work_id where s.id=r.id)
  when 'translation' then (select jsonb_build_array(t.slug,t.license,t.attribution,t.source_url) from public.translations t where t.id=r.id)
  when 'work' then (select jsonb_build_array(w.slug,w.license,w.attribution,w.source_url) from public.works w where w.id=r.id)
 end v from refs r
 )
 select case when count(*) filter(where v is null)=0 then encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(kind,id,encode(sha256(convert_to(v::text,'UTF8')),'hex')) order by kind,id),'[]'::jsonb)::text,'UTF8')),'hex') end from joined
$$;
revoke all on function private.project_backup_catalog(jsonb) from public,anon,authenticated,service_role;

-- An image or internal article/project link needs asset/reference remapping.
-- Never silently convert a restored rich document into plain text.
create function private.project_backup_blockers(p_rows jsonb) returns jsonb
language sql stable set search_path='' as $$
 with docs as (
  select r->'body_doc' doc from jsonb_each(p_rows) q cross join lateral jsonb_array_elements(q.value) r
  where r?'body_doc' and r->'body_doc'<>'null'::jsonb
 )
 select case when exists(select 1 from docs where doc is distinct from private.portable_doc(doc))
 then jsonb_build_array('A rich document contains an image or an internal article/project link. This archive is downloadable, but exact restoration of those assets or links is not supported yet.')
 else '[]'::jsonb end
$$;
revoke all on function private.project_backup_blockers(jsonb) from public,anon,authenticated,service_role;

-- Returned as text so a JSON.parse() in an HTTP client cannot round a bigint.
-- SQL STABLE obtains one MVCC snapshot for the complete read.
create function public.download_project_backup(p_project bigint) returns text
language plpgsql stable security definer set search_path='' as $$
declare p public.projects%rowtype; r record; data jsonb:='{}'; items jsonb; query text; fields text; n bigint:=0; payload jsonb; secret bytea; total bigint:=0; row_bytes bigint; accumulated_bytes bigint:=0; archive_text text;
begin
 if not public.project_backup_available() then raise exception 'Backup unavailable' using errcode='42501';end if;
 select * into p from public.projects where id=p_project and owner_id=auth.uid();
 if not found then raise exception 'Backup unavailable' using errcode='42501';end if;
 for r in select * from private.project_backup_spec() order by seq loop
  fields:=r.fields;
  if r.id_mode='id' then fields:='id,'||fields;end if;
  if r.id_mode='child' then
   query:=format('select %s from %I.%I where %s in (select id from public.%I where project_id=$1)',fields,r.schema_name,r.relation_name,
       case r.relation_name when 'commentary_footnotes' then 'commentary_id' else 'article_id' end,
       case r.relation_name when 'commentary_footnotes' then 'commentaries' else 'articles' end);
  else
   query:=format('select %s from %I.%I where project_id=$1%s',fields,r.schema_name,r.relation_name,
    case when r.condition<>'' then ' and '||r.condition else '' end);
  end if;
  -- Measure before allocating a JSON aggregate. No huge backup result is
  -- built and then discarded on the server.
  execute 'select count(*),coalesce(sum(octet_length(to_jsonb(q)::text)),0) from ('||query||' limit 50001) q' into n,row_bytes using p_project;
  total:=total+n;accumulated_bytes:=accumulated_bytes+row_bytes;
  if total>50000 then raise exception 'Backup exceeds the current 50000 entry limit; no data exported' using errcode='54000';end if;
  if accumulated_bytes>3500000 then raise exception 'Backup exceeds the current size limit; no data exported' using errcode='54000';end if;
  execute 'select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text),''[]''::jsonb) from ('||query||') q' into items using p_project;
  data:=data||jsonb_build_object(r.relation_name,items);
  if octet_length(data::text)>3500000 then raise exception 'Backup exceeds the current size limit; no data exported' using errcode='54000';end if;
 end loop;
 payload:=jsonb_build_object('format','drashx-project-draft','version',1,
  'owner',p.owner_id,'sourceSlug',p.slug,'title',p.title,'description',p.description,'sourceCreatedAt',p.created_at,
  'exportSettings',p.export_settings,'catalogDigest',private.project_backup_catalog(data),'rows',data,
  'restoreBlockers',private.project_backup_blockers(data),
  'exclusions',jsonb_build_array('Stock reference texts','Image binaries','Account/profile data and private per-user notes','Members, invitations, public pages and share links','Discussion replies, notifications and activity','Previous manuscript revisions, recorded editions and review approvals','Per-project publication credit consent'));
 if payload->>'catalogDigest' is null then raise exception 'Reference catalog is unavailable' using errcode='40001';end if;
 select signing_key into secret from private.project_backup_controls where singleton;
 archive_text:=jsonb_pretty(jsonb_build_object('payload',payload,'signature',encode(private.project_backup_mac(secret,convert_to(payload::text,'UTF8')),'hex')));
 if octet_length(archive_text)>4000000 then raise exception 'Backup exceeds the current size limit; no data exported' using errcode='54000';end if;
 return archive_text;
end $$;
revoke all on function public.download_project_backup(bigint) from public,anon,authenticated,service_role;
grant execute on function public.download_project_backup(bigint) to authenticated;

-- The source installation retains the signing key, not the archive. This
-- permits recovery even if the old project was deleted. An edited file, a file
-- signed for a different owner, or another installation fails closed.
create function private.verified_project_backup(p_archive text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare envelope jsonb; payload jsonb; secret bytea; expected text; r record; data jsonb; counts bigint;
begin
 if not public.project_backup_available() then raise exception 'Backup unavailable' using errcode='42501';end if;
 if p_archive is null or octet_length(p_archive)>4000000 then raise exception 'Invalid backup size' using errcode='22023';end if;
 envelope:=p_archive::jsonb;
 if jsonb_typeof(envelope) is distinct from 'object' or envelope-array['payload','signature']<>'{}'::jsonb then raise exception 'Invalid backup format' using errcode='22023';end if;
 payload:=envelope->'payload';data:=payload->'rows';
 select signing_key into secret from private.project_backup_controls where singleton;
 expected:=encode(private.project_backup_mac(secret,convert_to(payload::text,'UTF8')),'hex');
 if jsonb_typeof(payload) is distinct from 'object' or payload->>'format' is distinct from 'drashx-project-draft'
  or payload->'version' is distinct from '1'::jsonb or payload->>'owner' is distinct from auth.uid()::text
  or not private.project_backup_signature_matches(expected,envelope->>'signature') then
  raise exception 'This archive is not an unmodified backup for your account on this installation' using errcode='42501';
 end if;
 if jsonb_typeof(data) is distinct from 'object' or (select count(*) from jsonb_object_keys(data))<>(select count(*) from private.project_backup_spec())
  then raise exception 'Invalid backup entries' using errcode='22023';end if;
 for r in select * from private.project_backup_spec() loop
  if jsonb_typeof(data->r.relation_name) is distinct from 'array' then raise exception 'Invalid backup entries' using errcode='22023';end if;
 end loop;
 select sum(jsonb_array_length(value)) into counts from jsonb_each(data);
 if counts>50000 or octet_length(data::text)>3500000 then raise exception 'Invalid backup entries' using errcode='22023';end if;
 if private.project_backup_catalog(data) is distinct from payload->>'catalogDigest' or payload->>'catalogDigest' is null then
  raise exception 'Reference catalog changed; this backup needs review' using errcode='40001';
 end if;
 return payload;
exception when invalid_text_representation then raise exception 'Invalid backup file' using errcode='22023';
end $$;
revoke all on function private.verified_project_backup(text) from public,anon,authenticated,service_role;

create function public.preview_project_backup(p_archive text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare payload jsonb:=private.verified_project_backup(p_archive);
begin
 return jsonb_build_object('title',payload->>'title','sourceSlug',payload->>'sourceSlug',
  'counts',(select jsonb_object_agg(key,jsonb_array_length(value)) from jsonb_each(payload->'rows')),
  'blockers',private.project_backup_blockers(payload->'rows'),'exclusions',payload->'exclusions');
end $$;
revoke all on function public.preview_project_backup(text) from public,anon,authenticated,service_role;
grant execute on function public.preview_project_backup(text) to authenticated;

-- Restore requires a fresh slug + deliberate confirmation at the app. All
-- project-specific identities get new IDs; authored rows keep original author
-- IDs. A failed insert rolls back the WHOLE restore. Source project untouched.
create function public.restore_project_backup(p_archive text,p_title text,p_slug text,p_request uuid) returns text
language plpgsql security definer set search_path='' as $$
declare payload jsonb:=private.verified_project_backup(p_archive); data jsonb:=payload->'rows'; r record; item jsonb;
 new_project bigint; mapped jsonb:='{}'; new_id text; key text; fields text; stmt text; settings jsonb; old_settings jsonb;
 existing text; archive_digest text:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');
begin
 if p_request is null or char_length(btrim(coalesce(p_title,''))) not between 1 and 200 or coalesce(p_slug,'') !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  or char_length(p_slug)>180 then raise exception 'Choose a title for the new project' using errcode='22023';end if;
 if private.project_backup_blockers(data)<>'[]'::jsonb then raise exception 'This archive has unresolved assets or internal links; no project created' using errcode='22023';end if;
 -- A retry of the exact confirmation returns the same new private project.
 perform pg_advisory_xact_lock(hashtextextended('drashx:backup:'||auth.uid()::text||':'||p_request::text,0));
 select p.slug into existing from private.project_backup_restores z join public.projects p on p.id=z.project_id
 where z.actor=auth.uid() and z.request_id=p_request and z.digest=archive_digest and z.title=btrim(p_title);
 if found then return existing;end if;
 if exists(select 1 from private.project_backup_restores where actor=auth.uid() and request_id=p_request)
 then raise exception 'This restoration request has already been used' using errcode='40001';end if;
 insert into public.projects(slug,title,description,owner_id) values(p_slug,btrim(p_title),payload->>'description',auth.uid()) returning id into new_project;
 for r in select * from private.project_backup_spec() order by seq loop
  fields:=r.fields;
  for item in select value from jsonb_array_elements(data->r.relation_name) order by case when value->>'id' ~ '^[0-9]+$' then (value->>'id')::bigint end,value::text loop
   if r.id_mode='mapped' then
    item:=jsonb_set(item,'{edition_id}',(mapped->>('project_named_translation_editions:'||(item->>'edition_id')))::bigint::text::jsonb);
    item:=jsonb_set(item,'{family_id}',(mapped->>('project_translation_families:'||(item->>'family_id')))::bigint::text::jsonb);
   elsif r.id_mode='child' then
    key:=case r.relation_name when 'commentary_footnotes' then 'commentary_id' else 'article_id' end;
    item:=jsonb_set(item,array[key],(mapped->>(case key when 'commentary_id' then 'commentaries:' else 'articles:' end||(item->>key)))::bigint::text::jsonb);
   end if;
   if item is null then raise exception 'Backup contains an unresolved source identity' using errcode='22023';end if;
   if r.id_mode='child' then
    stmt:=format('insert into %I.%I(%s) select %s from jsonb_populate_record(null::%I.%I,$1)',r.schema_name,r.relation_name,fields,fields,r.schema_name,r.relation_name);
    execute stmt using item;
   else
    stmt:=format('insert into %I.%I(project_id,%s) select $2,%s from jsonb_populate_record(null::%I.%I,$1)',r.schema_name,r.relation_name,fields,fields,r.schema_name,r.relation_name);
    if r.id_mode='id' then
     execute stmt||' returning id::text' into new_id using item,new_project;
     mapped:=mapped||jsonb_build_object(r.relation_name||':'||(item->>'id'),new_id);
     -- The ordinary article-insert trigger attributes to the caller. Restore
     -- puts back the authenticated source attribution, including unknown NULL.
     if r.relation_name='chapter_intro_articles' then
      update public.chapter_intro_articles set credit_author_id=(item->>'credit_author_id')::uuid where id=new_id::bigint and project_id=new_project;
     end if;
    else execute stmt using item,new_project;
    end if;
   end if;
  end loop;
 end loop;
 -- Remap project-local PDF options, keeping safe manuscript metadata/layout.
 old_settings:=payload->'exportSettings';settings:=old_settings-array['researchArtifacts','excludedArticles'];
 if jsonb_typeof(old_settings->'researchArtifacts')='array' then
  select jsonb_set(settings,'{researchArtifacts}',coalesce(jsonb_agg(case when split_part(x,':',1)='map' then 'map:'||(mapped->>('project_maps:'||split_part(x,':',2))) when split_part(x,':',1)='timeline' then 'timeline:'||(mapped->>('project_timelines:'||split_part(x,':',2))) end order by ord) filter(where (split_part(x,':',1)='map' and mapped?('project_maps:'||split_part(x,':',2))) or (split_part(x,':',1)='timeline' and mapped?('project_timelines:'||split_part(x,':',2)))),'[]'::jsonb)) into settings
  from jsonb_array_elements_text(old_settings->'researchArtifacts') with ordinality values_(x,ord);
 end if;
 if jsonb_typeof(old_settings->'excludedArticles')='array' then
  select jsonb_set(settings,'{excludedArticles}',coalesce(jsonb_agg(case when split_part(x,':',1)='article' then 'article:'||(mapped->>('chapter_intro_articles:'||split_part(x,':',2))) else x end order by ord) filter(where split_part(x,':',1)<>'article' or mapped?('chapter_intro_articles:'||split_part(x,':',2))),'[]'::jsonb)) into settings from jsonb_array_elements_text(old_settings->'excludedArticles') with ordinality values_(x,ord);
 end if;
 update public.projects set export_settings=coalesce(settings,'{}'::jsonb) where id=new_project;
 insert into private.project_backup_restores(actor,request_id,digest,title,project_id)
 values(auth.uid(),p_request,archive_digest,btrim(p_title),new_project);
 return p_slug;
end $$;
-- Confirmation receipts disappear with the new project; no archive bodies are stored.
create table private.project_backup_restores(actor uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,digest text not null,title text not null,
 project_id bigint not null references public.projects(id) on delete cascade,primary key(actor,request_id));
alter table private.project_backup_restores enable row level security;
revoke all on private.project_backup_restores from public,anon,authenticated,service_role;
revoke all on function public.restore_project_backup(text,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.restore_project_backup(text,text,text,uuid) to authenticated;
commit;
