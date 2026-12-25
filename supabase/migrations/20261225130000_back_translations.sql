-- #190: what a translation says, written back in English by a person, so it can be checked against the original.
-- Beside the project languages in 20261225120000_project_languages.sql, with the same switch and the same people.
begin;
create table private.project_back_translations(
 project_id bigint not null,
 tag text not null,
 verse_id bigint not null references public.verses(id) on delete restrict,
 body text not null check(body~'[^[:space:]]' and char_length(body)<=8000),
 source text not null check(char_length(source)<=8000), -- the wording that was read, so a later change to it shows
 revision integer not null default 1,
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id) on delete set null,
 primary key(project_id,tag,verse_id),
 foreign key(project_id,tag) references private.project_languages(project_id,tag) on delete cascade);
create index project_back_translations_verse on private.project_back_translations(verse_id);
alter table private.project_back_translations enable row level security;
revoke all on private.project_back_translations from public,anon,authenticated,service_role;

create function public.read_back_translations(p_project bigint,p_tag text,p_book bigint,p_chapter integer) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) and exists(select 1 from private.project_languages l where l.project_id=p_project and l.tag=p_tag) then
  coalesce((select jsonb_agg(jsonb_build_object('verseId',t.verse_id,'body',t.body,'revision',t.revision,'source',t.source))
   from public.chapters c join public.verses v on v.chapter_id=c.id join private.project_back_translations t on t.verse_id=v.id and t.project_id=p_project and t.tag=p_tag
   where c.book_id=p_book and c.number=p_chapter),'[]'::jsonb) end
$$;
-- Same answers as save_language_verse. The verse must be translated, and p_source is the wording the person was shown.
create function public.save_back_translation(p_project bigint,p_tag text,p_verse bigint,p_revision integer,p_body text,p_source text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.project_back_translations%rowtype;
begin
 if not public.project_tools_available(p_project) or not private.has_project_permission(p_project,'edit_translation') then raise exception 'Languages unavailable' using errcode='42501';end if;
 if p_revision is null or p_body is null or char_length(p_body)>8000 or p_source is null or char_length(p_source)>8000 then raise exception 'Invalid back-translation' using errcode='22023';end if;
 perform 1 from private.project_languages l where l.project_id=p_project and l.tag=p_tag for key share;
 if not found then raise exception 'Language removed' using errcode='P0002';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:back:'||p_project||':'||p_tag||':'||p_verse,0));
 select * into r from private.project_back_translations t where t.project_id=p_project and t.tag=p_tag and t.verse_id=p_verse for update;
 if coalesce(r.revision,0)<>p_revision then return jsonb_build_object('changed',true,'body',coalesce(r.body,''),'revision',coalesce(r.revision,0),'source',r.source);end if;
 if p_body!~'[^[:space:]]' then
  delete from private.project_back_translations t where t.project_id=p_project and t.tag=p_tag and t.verse_id=p_verse;
  return jsonb_build_object('body','','revision',0);
 end if;
 if not exists(select 1 from private.project_language_verses t where t.project_id=p_project and t.tag=p_tag and t.verse_id=p_verse) then raise exception 'Verse is not translated' using errcode='22023';end if;
 insert into private.project_back_translations(project_id,tag,verse_id,body,source,updated_by) values(p_project,p_tag,p_verse,p_body,p_source,auth.uid())
  on conflict(project_id,tag,verse_id) do update set body=excluded.body,source=excluded.source,revision=private.project_back_translations.revision+1,updated_at=now(),updated_by=excluded.updated_by
  returning * into r;
 return jsonb_build_object('body',r.body,'revision',r.revision,'source',r.source);
end $$;
revoke all on function public.read_back_translations(bigint,text,bigint,integer),public.save_back_translation(bigint,text,bigint,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.read_back_translations(bigint,text,bigint,integer),public.save_back_translation(bigint,text,bigint,integer,text,text) to authenticated;
commit;
