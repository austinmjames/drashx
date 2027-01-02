-- Suggested edits to a verse's translation (#154). A member who can reply, but not change the translation, can propose new wording.
-- Verses have no discussion, so the suggestion carries its own reason. Whoever can edit the translation accepts or declines.
-- Only waiting suggestions are kept: accepted wording is in the translation, and the wording it replaced is in version history.
-- Off until the owner turns on private.project_tool_controls.
begin;

create table private.translation_suggestions (
 id bigint generated always as identity primary key,
 project_id bigint not null references public.projects(id) on delete cascade,
 verse_id bigint not null references public.verses(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 -- The wording the person was changing: edition, the project's own text if it had one, and footnotes.
 base jsonb not null check (octet_length(base::text)<=1600000),
 body text not null check (char_length(btrim(body)) between 1 and 20000),
 notes jsonb not null check (octet_length(notes::text)<=1600000),
 reason text check (char_length(reason) between 1 and 1000),
 unique(project_id,verse_id,author_id)
);
create index translation_suggestions_verse_idx on private.translation_suggestions(verse_id);
create index translation_suggestions_author_idx on private.translation_suggestions(author_id);
alter table private.translation_suggestions enable row level security;
revoke all on private.translation_suggestions from public,anon,authenticated,service_role;

-- Null text means the verse still reads as its base edition.
create function private.translation_wording(p_project bigint,p_verse bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'edition',coalesce((select s.edition from public.project_translation_settings s where s.project_id=p_project),'standard'),
  'body',(select t.body from public.project_verse_translations t where t.project_id=p_project and t.verse_id=p_verse and t.is_edited),
  'notes',(select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb)
   from public.project_verse_translation_footnotes n where n.project_id=p_project and n.verse_id=p_verse))
$$;

-- Waiting suggestions in one chapter: all of them for whoever can change the translation, otherwise only the person's own. Null while switched off.
create function public.translation_suggestions(p_project bigint,p_chapter bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then coalesce((
  select jsonb_agg(jsonb_build_object('id',s.id,'verse',s.verse_id,'author',s.author_id,'base',s.base,'body',s.body,'notes',s.notes,'reason',s.reason) order by s.id)
  from private.translation_suggestions s join public.verses v on v.id=s.verse_id
  where s.project_id=p_project and v.chapter_id=p_chapter and (s.author_id=auth.uid() or private.has_project_permission(p_project,'edit_translation'))),'[]'::jsonb) end
$$;

-- A new suggestion replaces the person's waiting one, under a new number, so a decision on the old wording cannot reach it.
create function public.suggest_translation_edit(p_project bigint,p_verse bigint,p_base jsonb,p_reason text,p_body text,p_notes jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare v_id bigint; v_notes jsonb;
begin
 if not public.project_tools_available(p_project) or not coalesce(private.has_project_permission(p_project,'add_replies'),false)
  or coalesce(private.has_project_permission(p_project,'edit_translation'),false)
  or not exists(select 1 from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id
   where v.id=p_verse and private.editable_translation(w.slug) is not null) then
  raise exception 'Cannot suggest an edit here' using errcode='42501';
 end if;
 -- The same limits as saving the translation itself.
 if coalesce(char_length(btrim(p_body)),0) not between 1 and 20000 or char_length(coalesce(p_reason,''))>1000
  or coalesce(jsonb_typeof(p_notes),'')<>'array' then raise exception 'Invalid suggestion' using errcode='22023';end if;
 if jsonb_array_length(p_notes)>100
  or exists(select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer,body text)
   where n.sort_order is null or n.sort_order not between 1 and 9999 or coalesce(char_length(btrim(n.body)),0) not between 1 and 12000)
  or (select count(distinct n.sort_order) from jsonb_to_recordset(p_notes) as n(sort_order integer))<>jsonb_array_length(p_notes) then
  raise exception 'Invalid suggestion' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:suggest-translation:'||p_project||':'||p_verse||':'||auth.uid(),0));
 if p_base is distinct from private.translation_wording(p_project,p_verse) then raise exception 'Translation changed since it was shown' using errcode='40001';end if;
 select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',btrim(n.body)) order by n.sort_order),'[]'::jsonb) into v_notes
  from jsonb_to_recordset(p_notes) as n(sort_order integer,body text);
 if p_base->>'body'=p_body and p_base->'notes'=v_notes then raise exception 'Nothing was changed' using errcode='22023';end if;
 delete from private.translation_suggestions s where s.project_id=p_project and s.verse_id=p_verse and s.author_id=auth.uid();
 insert into private.translation_suggestions(project_id,verse_id,author_id,base,body,notes,reason)
  values(p_project,p_verse,auth.uid(),p_base,p_body,v_notes,nullif(btrim(p_reason),'')) returning id into v_id;
 return v_id;
end $$;

-- Takes one waiting suggestion off the list, after checking who is asking and, to accept, that nothing moved. Returns what to save.
create function private.take_translation_suggestion(p_project bigint,p_suggestion bigint,p_choice text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.translation_suggestions%rowtype; t public.project_verse_translations%rowtype; v_current jsonb; v_kept jsonb; v_place record;
begin
 if p_choice is null or p_choice not in ('accept','decline','withdraw') then raise exception 'Choose accept, decline or withdraw' using errcode='22023';end if;
 if not public.project_tools_available(p_project) or (p_choice<>'withdraw' and not coalesce(private.has_project_permission(p_project,'edit_translation'),false)) then
  raise exception 'Only someone who can edit the translation can decide' using errcode='42501';
 end if;
 select * into s from private.translation_suggestions x where x.id=p_suggestion and x.project_id=p_project;
 -- Same order as saving: the verse's translation first, then the suggestion.
 if s.id is not null then select * into t from public.project_verse_translations x where x.project_id=p_project and x.verse_id=s.verse_id for update;end if;
 select * into s from private.translation_suggestions x where x.id=p_suggestion and x.project_id=p_project for update;
 if s.id is null or (p_choice='withdraw' and s.author_id is distinct from auth.uid()) then raise exception 'Already decided or withdrawn' using errcode='55000';end if;
 if p_choice='accept' then
  v_current:=private.translation_wording(p_project,s.verse_id);
  if s.base is distinct from v_current then raise exception 'Translation changed since it was suggested' using errcode='40001';end if;
  -- Always keep the project's own wording being replaced, even when the same person saved a moment ago.
  if t.is_edited then
   v_kept:=private.project_entry_content('translation',to_jsonb(t));
   if (select r.content from private.project_revisions r where r.project_id=p_project and r.kind='translation' and r.entity_id=s.verse_id order by r.id desc limit 1) is distinct from v_kept then
    perform private.add_project_revision(p_project,'translation',s.verse_id,v_kept);
   end if;
  end if;
 end if;
 delete from private.translation_suggestions x where x.id=s.id;
 select b.slug book,c.number chapter,b.work_id work into v_place from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id where v.id=s.verse_id;
 return jsonb_build_object('verse',s.verse_id,'book',v_place.book,'chapter',v_place.chapter,'work',v_place.work,'body',s.body,'notes',s.notes,
  'edition',s.base->>'edition','expected',t.updated_at,'expectedNotes',s.base->'notes');
end $$;

-- Saves with the person's own rights through the ordinary checked save, so every rule about naming and editions still holds.
create function public.settle_translation_suggestion(p_project bigint,p_suggestion bigint,p_choice text,p_named_edition bigint default null) returns bigint
language plpgsql security invoker set search_path='' as $$
declare v jsonb;
begin
 v:=private.take_translation_suggestion(p_project,p_suggestion,p_choice);
 if p_choice='accept' then
  if public.named_project_translations_available() then
   perform public.studio_save_named_translation_checked(p_project,(v->>'work')::bigint,p_named_edition,null,v->>'book',(v->>'chapter')::integer,(v->>'verse')::bigint,
    v->>'body',v->'notes',v->>'edition',(v->>'expected')::timestamptz,v->'expectedNotes');
  else
   perform public.studio_save_translation_checked(p_project,v->>'book',(v->>'chapter')::integer,(v->>'verse')::bigint,
    v->>'body',v->'notes',v->>'edition',(v->>'expected')::timestamptz,v->'expectedNotes');
  end if;
 end if;
 return (v->>'verse')::bigint;
end $$;

do $$ declare f text; begin
 foreach f in array array['private.translation_wording(bigint,bigint)','private.take_translation_suggestion(bigint,bigint,text)',
  'public.translation_suggestions(bigint,bigint)','public.suggest_translation_edit(bigint,bigint,jsonb,text,text,jsonb)','public.settle_translation_suggestion(bigint,bigint,text,bigint)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  if f<>'private.translation_wording(bigint,bigint)' then execute format('grant execute on function %s to authenticated',f);end if;
 end loop;
end $$;
commit;
