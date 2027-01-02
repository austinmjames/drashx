-- Suggested edits to articles (#154). A member who can reply, but not change articles, can propose new wording.
-- The suggestion belongs to a discussion note on the article, which carries the reason. Any project editor accepts or declines.
-- Only waiting suggestions are kept here: accepted wording is in the article, and the wording it replaced is in version history.
-- Off until the owner turns on private.project_tool_controls.
begin;

create table private.article_suggestions (
 note_id bigint primary key references public.chapter_intro_notes(id) on delete cascade,
 article_id bigint not null references public.chapter_intro_articles(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 -- Identifies the wording the person was changing.
 base text not null,
 content jsonb not null check (octet_length(content::text)<=2900000),
 unique(article_id,author_id)
);
create index article_suggestions_author_idx on private.article_suggestions(author_id);
alter table private.article_suggestions enable row level security;
revoke all on private.article_suggestions from public,anon,authenticated,service_role;

create function private.article_wording(p_article bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select private.project_entry_content('article',to_jsonb(a)) from public.chapter_intro_articles a where a.id=p_article
$$;

create function private.can_suggest_article_edit(p_project bigint) returns boolean language sql stable security definer set search_path='' as $$
 select public.project_tools_available(p_project) and coalesce(private.has_project_permission(p_project,'add_replies'),false) and not coalesce(private.can_edit(p_project),false)
$$;

-- The article as it is now, the value that identifies it, and what is waiting: everything for an editor, otherwise only the person's own.
-- One answer, so wording opened for suggesting always matches its identifier.
create function public.article_suggestions(p_project bigint,p_article bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('current',w.content,'seen',md5(w.content::text),'canSuggest',private.can_suggest_article_edit(p_project),'waiting',coalesce((
   select jsonb_agg(jsonb_build_object('note',s.note_id,'author',s.author_id,'content',s.content,'outdated',s.base<>md5(w.content::text),'canDecide',private.can_edit(p_project)) order by s.note_id)
   from private.article_suggestions s join public.chapter_intro_notes n on n.id=s.note_id
   where s.article_id=a.id and n.resolved_at is null and (s.author_id=auth.uid() or private.can_edit(p_project))),'[]'::jsonb))
 from public.chapter_intro_articles a cross join lateral (select private.article_wording(a.id) content) w
 where a.id=p_article and a.project_id=p_project and public.project_tools_available(p_project)
$$;

-- A new suggestion replaces the person's waiting one. The article itself is not touched.
create function public.suggest_article_edit(p_project bigint,p_article bigint,p_seen text,p_reason text,p_title text,p_body text,p_document jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare v_current jsonb; v_new jsonb; v_old bigint; v_note bigint;
begin
 -- Article first, then notes, in every function here.
 perform 1 from public.chapter_intro_articles a where a.id=p_article and a.project_id=p_project for share;
 if not found or not private.can_suggest_article_edit(p_project) then raise exception 'Cannot suggest an edit here' using errcode='42501';end if;
 -- The same limits as saving the article itself.
 if coalesce(char_length(btrim(p_title)),0) not between 1 and 200 or char_length(coalesce(p_reason,''))>1000
  or coalesce(char_length(private.article_text_trim(p_body)),0) not between 1 and 150000
  or p_document->>'type' is distinct from 'doc' or octet_length(p_document::text)>2250000
  or private.article_text_trim(private.article_doc_text(p_document,'',0)) is distinct from private.article_text_trim(p_body) then
  raise exception 'Invalid suggestion' using errcode='22023';
 end if;
 v_current:=private.article_wording(p_article);
 if p_seen is distinct from md5(v_current::text) then raise exception 'Article changed since it was shown' using errcode='40001';end if;
 v_new:=jsonb_build_object('title',btrim(p_title),'body',p_body,'document',p_document);
 if v_current=v_new then raise exception 'Nothing was changed' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('drashx:suggest-article:'||p_article||':'||auth.uid(),0));
 select s.note_id into v_old from private.article_suggestions s where s.article_id=p_article and s.author_id=auth.uid();
 if v_old is not null then perform private.close_article_suggestion(v_old);end if;
 insert into public.chapter_intro_notes(article_id,author_id,body)
  values(p_article,auth.uid(),coalesce(nullif(btrim(p_reason),''),'Suggested an edit.')) returning id into v_note;
 insert into private.article_suggestions(note_id,article_id,author_id,base,content) values(v_note,p_article,auth.uid(),p_seen,v_new);
 return v_note;
end $$;

-- Settling removes the proposed wording and resolves its note, so the discussion stays readable.
create function private.close_article_suggestion(p_note bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.article_suggestions%rowtype;
begin
 perform 1 from public.chapter_intro_notes n where n.id=p_note for update;
 delete from private.article_suggestions x where x.note_id=p_note returning * into s;
 if s.note_id is null then return null;end if;
 if private.reply_branches_enabled() then update public.chapter_intro_notes n set resolved_at=now() where n.id=p_note and n.resolved_at is null;end if;
 return jsonb_build_object('base',s.base,'content',s.content);
end $$;

-- 'accept' and 'decline' are for project editors, 'withdraw' for whoever suggested it.
create function public.settle_article_suggestion(p_project bigint,p_article bigint,p_note bigint,p_choice text,p_seen text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare s private.article_suggestions%rowtype; v jsonb; v_current jsonb;
begin
 if p_choice is null or p_choice not in ('accept','decline','withdraw') then raise exception 'Choose accept, decline or withdraw' using errcode='22023';end if;
 perform 1 from public.chapter_intro_articles a where a.id=p_article and a.project_id=p_project for update;
 if not found or not public.project_tools_available(p_project) then raise exception 'Cannot decide here' using errcode='42501';end if;
 if p_choice<>'withdraw' and not coalesce(private.can_edit(p_project),false) then raise exception 'Only a project editor can decide' using errcode='42501';end if;
 -- Resolving the note by hand also ends the suggestion, so lock the note before looking.
 perform 1 from public.chapter_intro_notes n where n.id=p_note and n.article_id=p_article and n.resolved_at is null for update;
 if found then select * into s from private.article_suggestions x where x.note_id=p_note and x.article_id=p_article;end if;
 if s.note_id is null or (p_choice='withdraw' and s.author_id is distinct from auth.uid()) then raise exception 'Already decided or withdrawn' using errcode='55000';end if;
 if p_choice='accept' then
  v_current:=private.article_wording(p_article);
  -- Both must hold: the article is as it was when suggested, and as it was on the screen of whoever accepts.
  if s.base<>md5(v_current::text) or p_seen is distinct from s.base then raise exception 'Article changed since it was shown' using errcode='40001';end if;
 end if;
 v:=private.close_article_suggestion(p_note);
 if p_choice='accept' then
  -- Always keep the wording being replaced, even when the same person saved a moment ago.
  if (select r.content from private.project_revisions r where r.project_id=p_project and r.kind='article' and r.entity_id=p_article order by r.id desc limit 1) is distinct from v_current then
   perform private.add_project_revision(p_project,'article',p_article,v_current);
  end if;
  update public.chapter_intro_articles a set title=v->'content'->>'title',body=v->'content'->>'body',body_doc=v->'content'->'document' where a.id=p_article;
 end if;
 return true;
end $$;

do $$ declare f text; begin
 foreach f in array array['private.article_wording(bigint)','private.can_suggest_article_edit(bigint)','private.close_article_suggestion(bigint)',
  'public.article_suggestions(bigint,bigint)','public.suggest_article_edit(bigint,bigint,text,text,text,text,jsonb)','public.settle_article_suggestion(bigint,bigint,bigint,text,text)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  if f like 'public.%' then execute format('grant execute on function %s to authenticated',f);end if;
 end loop;
end $$;
commit;
