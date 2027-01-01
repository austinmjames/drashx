-- #502: "Start from" follows the one rule for which texts can be translated (private.editable_translations).
-- It named the Tanakh and New Testament itself. Those two are still the only texts switched on, so nothing changes until another one is.
-- Needs 20261226010000 (start from a translation) and 20261226030000 (the rule). Only the two marked lines differ from 20261226010000.
begin;
create or replace function private.start_translations(p_user uuid) returns table(edition bigint,revision bigint,project bigint,project_title text,work bigint,work_slug text,work_title text,name text,base text,own integer,shared integer,digest text)
language sql stable security definer set search_path='' as $$
 select e.id,e.revision,p.id,p.title,w.id,w.slug,w.title,e.display_name,e.base_edition,count(*) filter(where o.own)::integer,count(*) filter(where not coalesce(o.own,false))::integer,
  -- Covers every verse, word and footnote that would be copied.
  md5(string_agg(o.key||o.item::text,'|' order by o.key) filter(where o.own))
 from public.projects p join private.project_named_translation_editions e on e.project_id=p.id join public.works w on w.id=e.work_id
  and private.editable_translation(w.slug) is not null -- changed
 join public.project_translation_settings s on s.project_id=p.id and s.edition=e.base_edition
 join public.books b on b.work_id=w.id join public.chapters c on c.book_id=b.id join public.verses v on v.chapter_id=c.id
 join public.project_verse_translations t on t.project_id=p.id and t.verse_id=v.id and t.is_edited
 left join private.own_work(p_user,p.id) o on o.kind='translation' and o.key='v'||t.verse_id
 where p.owner_id=p_user group by e.id,p.id,w.id having bool_and(t.base_edition=e.base_edition)
$$;
-- Null means the translation is no longer what was chosen, and nothing was created. It is answered, not raised, because the API retries SQLSTATE 40001.
create or replace function public.create_project_from_translation(p_slug text,p_title text,p_description text,p_edition bigint,p_revision bigint,p_digest text) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid:=private.work_import_user();src record;named record;items jsonb;digest text;created bigint;
begin
 if not private.work_import_pro(me) or not public.named_project_translations_available() then raise exception 'Starting from a translation needs Pro' using errcode='42501';end if;
 if char_length(btrim(coalesce(p_title,''))) not between 1 and 200 then raise exception 'Invalid project' using errcode='22023';end if;
 -- Renaming, moving or deleting the source waits until this is done.
 select e.revision,e.abbreviation,e.edition_year into named from private.project_named_translation_editions e join public.projects p on p.id=e.project_id where e.id=p_edition and p.owner_id=me for share;
 select * into src from private.start_translations(me) s where s.edition=p_edition;
 if src.edition is null or src.revision is distinct from p_revision or named.revision is distinct from p_revision then return null;end if;
 -- One statement reads all of it at one moment, and exactly what it read is compared and copied, so an edit made meanwhile cannot slip in.
 -- Whether only Find & Replace changed a verse is read in the same moment, so the copy never calls a hand edit a bulk one.
 select jsonb_agg(o.item||jsonb_build_object('bulk',m.verse_id is not null)),md5(string_agg(o.key||o.item::text,'|' order by o.key)) into items,digest from private.own_work(me,src.project) o
  join public.verses v on 'v'||v.id=o.key join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id
  left join private.project_bulk_translation_only m on m.project_id=src.project and m.verse_id=v.id
  where o.kind='translation' and o.own and b.work_id=src.work;
 if items is null or digest is distinct from p_digest then return null;end if;
 insert into public.projects(slug,title,description,owner_id) values(p_slug,btrim(p_title),coalesce(p_description,''),me) returning id into created;
 insert into public.project_translation_settings(project_id,edition) values(created,src.base) on conflict(project_id) do update set edition=excluded.edition;
 insert into public.project_verse_translations(project_id,verse_id,body,is_edited,updated_by,base_edition,base_translation_id)
  select created,(i->>'verse')::bigint,i->>'body',true,me,src.base,(select t.id from public.translations t where t.slug=private.editable_translation(src.work_slug)) -- changed
  from jsonb_array_elements(items) i;
 insert into private.project_bulk_translation_only(project_id,verse_id)
  select created,(i->>'verse')::bigint from jsonb_array_elements(items) i where (i->>'bulk')::boolean;
 insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body)
  select created,(i->>'verse')::bigint,(f->>'n')::integer,f->>'body' from jsonb_array_elements(items) i cross join lateral jsonb_array_elements(i->'notes') f;
 insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition,abbreviation,edition_year) values(created,src.work,src.name,src.base,named.abbreviation,named.edition_year);
 return p_slug;
end $$;
commit;
