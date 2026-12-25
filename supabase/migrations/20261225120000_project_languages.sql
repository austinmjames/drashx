-- #192: project translations in languages other than English. English stays in project_verse_translations.
-- Uses the project tools switch from 20261224211000_project_tools.sql, so nothing is reachable while that is off.
begin;
create table private.project_languages(
 project_id bigint not null references public.projects(id) on delete cascade,
 tag text not null check(tag~'^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$' and split_part(tag,'-',1)<>'en'),
 created_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null,
 primary key(project_id,tag));
create table private.project_language_verses(
 project_id bigint not null,
 tag text not null,
 verse_id bigint not null references public.verses(id) on delete restrict,
 body text not null check(body~'[^[:space:]]' and char_length(body)<=8000),
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 primary key(project_id,tag,verse_id),
 foreign key(project_id,tag) references private.project_languages(project_id,tag) on delete cascade);
create index project_language_verses_verse on private.project_language_verses(verse_id);
alter table private.project_languages enable row level security;
alter table private.project_language_verses enable row level security;
revoke all on private.project_languages,private.project_language_verses from public,anon,authenticated,service_role;

create function public.list_project_languages(p_project bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then jsonb_build_object(
  'canManage',private.can_edit(p_project),'canTranslate',private.has_project_permission(p_project,'edit_translation'),
  'languages',coalesce((select jsonb_agg(jsonb_build_object('tag',l.tag,'verses',(select count(*) from private.project_language_verses v where v.project_id=l.project_id and v.tag=l.tag)) order by l.created_at,l.tag)
   from private.project_languages l where l.project_id=p_project),'[]'::jsonb)) end
$$;
create function public.add_project_language(p_project bigint,p_tag text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.project_tools_available(p_project) or not private.can_edit(p_project) then raise exception 'Languages unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:languages:'||p_project,0));
 if (select count(*) from private.project_languages l where l.project_id=p_project and l.tag<>p_tag)>=20 then raise exception 'Language limit reached' using errcode='54000';end if;
 insert into private.project_languages(project_id,tag,created_by) values(p_project,p_tag,auth.uid()) on conflict do nothing;
end $$;
-- Removes the language with its verses. p_verses is the count the person agreed to delete; if it is different now, nothing is removed and false comes back.
-- Changed rows are answered, not raised: PostgREST 12 to 14 retries SQLSTATE 40001 without end.
create function public.remove_project_language(p_project bigint,p_tag text,p_verses integer) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.project_tools_available(p_project) or not private.can_edit(p_project) then raise exception 'Languages unavailable' using errcode='42501';end if;
 perform 1 from private.project_languages l where l.project_id=p_project and l.tag=p_tag for update;
 if (select count(*) from private.project_language_verses v where v.project_id=p_project and v.tag=p_tag) is distinct from p_verses::bigint then return false;end if;
 delete from private.project_languages l where l.project_id=p_project and l.tag=p_tag;
 return true;
end $$;
-- One book, or one chapter of it. A language the project does not have reads as null.
create function public.read_language_verses(p_project bigint,p_tag text,p_book bigint,p_chapter integer default null) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) and exists(select 1 from private.project_languages l where l.project_id=p_project and l.tag=p_tag) then
  coalesce((select jsonb_agg(jsonb_build_object('verseId',t.verse_id,'body',t.body,'revision',t.revision))
   from public.chapters c join public.verses v on v.chapter_id=c.id join private.project_language_verses t on t.verse_id=v.id and t.project_id=p_project and t.tag=p_tag
   where c.book_id=p_book and (p_chapter is null or c.number=p_chapter)),'[]'::jsonb) end
$$;
-- Returns the saved row. If someone else saved first, nothing is written and their row comes back with "changed". Empty text clears the verse.
create function public.save_language_verse(p_project bigint,p_tag text,p_verse bigint,p_revision integer,p_body text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.project_language_verses%rowtype;
begin
 if not public.project_tools_available(p_project) or not private.has_project_permission(p_project,'edit_translation') then raise exception 'Languages unavailable' using errcode='42501';end if;
 if p_revision is null or p_body is null or char_length(p_body)>8000 or not exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where v.id=p_verse and w.slug<>'quran') then
  raise exception 'Invalid verse' using errcode='22023';end if;
 perform 1 from private.project_languages l where l.project_id=p_project and l.tag=p_tag for key share;
 if not found then raise exception 'Language removed' using errcode='P0002';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:language:'||p_project||':'||p_tag||':'||p_verse,0));
 select * into r from private.project_language_verses t where t.project_id=p_project and t.tag=p_tag and t.verse_id=p_verse for update;
 if coalesce(r.revision,0)<>p_revision then return jsonb_build_object('changed',true,'body',coalesce(r.body,''),'revision',coalesce(r.revision,0));end if;
 if p_body!~'[^[:space:]]' then
  delete from private.project_language_verses t where t.project_id=p_project and t.tag=p_tag and t.verse_id=p_verse;
  return jsonb_build_object('body','','revision',0);
 end if;
 insert into private.project_language_verses(project_id,tag,verse_id,body,updated_by) values(p_project,p_tag,p_verse,p_body,auth.uid())
  on conflict(project_id,tag,verse_id) do update set body=excluded.body,revision=private.project_language_verses.revision+1,updated_at=now(),updated_by=excluded.updated_by
  returning * into r;
 return jsonb_build_object('body',r.body,'revision',r.revision);
end $$;

revoke all on function public.list_project_languages(bigint),public.add_project_language(bigint,text),public.remove_project_language(bigint,text,integer),
 public.read_language_verses(bigint,text,bigint,integer),public.save_language_verse(bigint,text,bigint,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.list_project_languages(bigint),public.add_project_language(bigint,text),public.remove_project_language(bigint,text,integer),
 public.read_language_verses(bigint,text,bigint,integer),public.save_language_verse(bigint,text,bigint,integer,text) to authenticated;
commit;
