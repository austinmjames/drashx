-- Suggested edits to commentary (#154). A member who can reply can propose new wording for someone else's note.
-- The suggestion belongs to a reply on that note, so notifications, resolving, blocking and withdrawing are the ones
-- replies already have. The note changes only when its author or a project admin accepts, through the normal save.
-- Off until the owner turns on private.project_tool_controls.
begin;

create table private.commentary_suggestions (
 reply_id bigint primary key references public.project_commentary_discussions(id) on delete cascade,
 commentary_id bigint not null references public.commentaries(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 -- Identifies the wording the person was changing.
 base text not null,
 content jsonb not null check (octet_length(content::text)<=1600000),
 status text not null default 'pending' check (status in ('pending','accepted','declined')),
 decided_by uuid references auth.users(id) on delete set null,
 decided_at timestamptz,
 check ((status='pending')=(decided_at is null))
);
create index commentary_suggestions_note_idx on private.commentary_suggestions(commentary_id) where status='pending';
create unique index commentary_suggestions_one_each on private.commentary_suggestions(commentary_id,author_id) where status='pending';
alter table private.commentary_suggestions enable row level security;
revoke all on private.commentary_suggestions from public,anon,authenticated,service_role;

create function private.commentary_wording(p_entry bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select private.project_entry_content('commentary',to_jsonb(c)) from public.commentaries c where c.id=p_entry
$$;

-- What a person needs before suggesting: the wording as it is now, and the value that identifies it.
create function public.read_commentary_for_suggestion(p_project bigint,p_entry bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('content',w.content,'seen',md5(w.content::text)) from public.commentaries c
 cross join lateral (select private.commentary_wording(c.id) content) w
 where c.id=p_entry and c.project_id=p_project and public.project_tools_available(p_project)
  and private.has_project_permission(p_project,'add_replies') and c.author_id is distinct from auth.uid()
$$;

create function private.keep_commentary_suggestion(p_reply bigint,p_seen text,p_content jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v_entry bigint; v_project bigint; v_current jsonb;
begin
 -- Only for a reply the caller has just written themselves, on a note by someone else.
 select c.id,c.project_id into v_entry,v_project from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
  where d.id=p_reply and d.author_id=auth.uid() and c.author_id is distinct from auth.uid();
 if v_entry is null or not public.project_tools_available(v_project) then raise exception 'Cannot suggest an edit here' using errcode='42501';end if;
 perform 1 from public.commentaries c where c.id=v_entry for share;
 v_current:=private.commentary_wording(v_entry);
 if p_seen is distinct from md5(v_current::text) then raise exception 'Entry changed since it was shown' using errcode='40001';end if;
 if v_current=p_content then raise exception 'Nothing was changed' using errcode='22023';end if;
 insert into private.commentary_suggestions(reply_id,commentary_id,author_id,base,content) values(p_reply,v_entry,auth.uid(),p_seen,p_content);
end $$;

-- A withdrawal is distinct from ordinary reply deletion. Lock the reply first, then its
-- dependent suggestion (same order as settlement); a stale form cannot delete a settled reply.
create function private.lock_own_waiting_suggestion(p_project bigint,p_entry bigint,p_reply bigint) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.project_tools_available(p_project)
  or not private.has_project_permission(p_project,'delete_replies') then return false;end if;
 perform 1 from public.project_commentary_discussions d join public.commentaries c on c.id=d.commentary_id
  where d.id=p_reply and d.commentary_id=p_entry and c.project_id=p_project
   and d.author_id=auth.uid() and d.resolved_at is null for update of d;
 if not found then return false;end if;
 perform 1 from private.commentary_suggestions s where s.reply_id=p_reply and s.commentary_id=p_entry
  and s.author_id=auth.uid() and s.status='pending' for update;
 return found;
end $$;
create function public.withdraw_commentary_suggestion(p_project bigint,p_entry bigint,p_reply bigint) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 if not private.lock_own_waiting_suggestion(p_project,p_entry,p_reply) then return false;end if;
 delete from public.project_commentary_discussions d where d.id=p_reply and d.commentary_id=p_entry
  and d.author_id=auth.uid() and d.resolved_at is null;
 return found;
end $$;

-- Runs with the person's own rights, so the reply obeys the usual rules. A new suggestion replaces their waiting one.
create function public.suggest_commentary_edit(p_project bigint,p_entry bigint,p_seen text,p_reason text,p_style text,p_title text,p_body text,p_document jsonb,p_end bigint,p_notes jsonb) returns bigint
language plpgsql security invoker set search_path='' as $$
declare v_reply bigint; v_old bigint; v_verse bigint;
begin
 select c.verse_id into v_verse from public.commentaries c where c.id=p_entry and c.project_id=p_project;
 if v_verse is null then raise exception 'Commentary not found' using errcode='42501';end if;
 -- The same limits as saving the note itself.
 if p_style is null or p_style not in ('lemma','note','callout') or coalesce(char_length(btrim(p_body)),0) not between 1 and 20000
  or char_length(coalesce(p_title,''))>200 or (p_style='callout' and nullif(btrim(p_title),'') is null)
  or p_document->>'type' is distinct from 'doc' or octet_length(p_document::text)>150000
  or coalesce(jsonb_typeof(p_notes),'')<>'array' or jsonb_array_length(p_notes)>100
  or exists(select 1 from jsonb_to_recordset(p_notes) as n(sort_order integer,body text)
   where n.sort_order is null or n.sort_order not between 1 and 9999 or coalesce(char_length(btrim(n.body)),0) not between 1 and 12000)
  or (select count(distinct n.sort_order) from jsonb_to_recordset(p_notes) as n(sort_order integer))<>jsonb_array_length(p_notes)
  or (p_end is not null and not exists(select 1 from public.verses a join public.verses b on a.chapter_id=b.chapter_id where a.id=v_verse and b.id=p_end and b.number>a.number)) then
  raise exception 'Invalid suggestion' using errcode='22023';
 end if;
 -- Use the same passage lock as settlement before touching a prior suggestion.
 perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||p_project||':'||v_verse,0));
 perform pg_advisory_xact_lock(hashtextextended('drashx:suggest:'||p_entry||':'||auth.uid(),0));
 v_old:=private.my_commentary_suggestion(p_entry);
 if v_old is not null and not public.withdraw_commentary_suggestion(p_project,p_entry,v_old) then
  raise exception 'Previous suggestion is no longer waiting' using errcode='55000';
 end if;
 insert into public.project_commentary_discussions(commentary_id,author_id,body)
  values(p_entry,auth.uid(),coalesce(nullif(btrim(p_reason),''),'Suggested an edit.')) returning id into v_reply;
 perform private.keep_commentary_suggestion(v_reply,p_seen,jsonb_build_object('title',nullif(btrim(p_title),''),'body',p_body,'document',p_document,'style',p_style,'end',p_end,
  'notes',(select coalesce(jsonb_agg(jsonb_build_object('sort_order',n.sort_order,'body',n.body) order by n.sort_order),'[]'::jsonb) from jsonb_to_recordset(p_notes) as n(sort_order integer,body text))));
 return v_reply;
end $$;
create function private.my_commentary_suggestion(p_entry bigint) returns bigint language sql stable security definer set search_path='' as $$
 select s.reply_id from private.commentary_suggestions s where s.commentary_id=p_entry and s.author_id=auth.uid() and s.status='pending'
$$;

-- Waiting suggestions in one chapter: all of them for whoever can change the note, otherwise only the person's own.
create function public.commentary_suggestions(p_project bigint,p_chapter bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.project_tools_available(p_project) then coalesce((
  select jsonb_agg(jsonb_build_object('reply',s.reply_id,'entry',s.commentary_id,'author',s.author_id,'createdAt',d.created_at,'reason',d.body,'content',s.content,
   'current',w.content,'seen',md5(w.content::text),'outdated',s.base<>md5(w.content::text),'canDecide',private.can_edit_verse_post(p_project,c.author_id)) order by d.created_at,s.reply_id)
  from private.commentary_suggestions s join public.project_commentary_discussions d on d.id=s.reply_id join public.commentaries c on c.id=s.commentary_id
  join public.verses v on v.id=c.verse_id cross join lateral (select private.commentary_wording(c.id) content) w
  where s.status='pending' and d.resolved_at is null and v.chapter_id=p_chapter and c.project_id=p_project
   and (s.author_id=auth.uid() or private.can_edit_verse_post(p_project,c.author_id))),'[]'::jsonb) end
$$;

-- Locks the note, checks who is deciding and what they saw, keeps the wording being replaced, and hands back what to save.
create function private.settle_commentary_suggestion(p_reply bigint,p_accept boolean,p_seen text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.commentary_suggestions%rowtype; c public.commentaries%rowtype; v_current jsonb; v_resolved timestamptz;
begin
 if p_accept is null then raise exception 'Choose accept or decline' using errcode='22023';end if;
 select * into s from private.commentary_suggestions x where x.reply_id=p_reply;
 -- Same order as the studio save: passage first, then the entry.
 select * into c from public.commentaries x where x.id=s.commentary_id;
 if c.id is not null then perform pg_advisory_xact_lock(hashtextextended('drashx:studio:'||c.project_id||':'||c.verse_id,0));end if;
 select * into c from public.commentaries x where x.id=s.commentary_id for update;
 if c.id is null or not public.project_tools_available(c.project_id) or not private.can_edit_verse_post(c.project_id,c.author_id) then
  raise exception 'Only the commentary author or an admin can decide' using errcode='42501';
 end if;
 -- The ordinary reply can be resolved or withdrawn independently. Lock it before its dependent suggestion,
 -- matching the delete/cascade order, and refuse a stale decision after resolution.
 select d.resolved_at into v_resolved from public.project_commentary_discussions d where d.id=p_reply and d.commentary_id=c.id for update;
 if not found then raise exception 'Already decided or withdrawn' using errcode='55000';end if;
 select * into s from private.commentary_suggestions x where x.reply_id=p_reply and x.commentary_id=c.id for update;
 if s.reply_id is null or s.status<>'pending' or v_resolved is not null then raise exception 'Already decided or withdrawn' using errcode='55000';end if;
 if p_accept then
  v_current:=private.commentary_wording(c.id);
  -- Both must hold: the note is as it was when suggested, and as it was on the screen of whoever accepts.
  if s.base<>md5(v_current::text) or p_seen is distinct from s.base then raise exception 'Entry changed since it was shown' using errcode='40001';end if;
  if (select r.content from private.project_revisions r where r.project_id=c.project_id and r.kind='commentary' and r.entity_id=c.id order by r.id desc limit 1) is distinct from v_current then
   perform private.add_project_revision(c.project_id,'commentary',c.id,v_current);
  end if;
 end if;
 update private.commentary_suggestions x set status=case when p_accept then 'accepted' else 'declined' end,decided_by=auth.uid(),decided_at=now() where x.reply_id=p_reply;
 update public.project_commentary_discussions d set resolved_at=now() where d.id=p_reply and d.resolved_at is null;
 return jsonb_build_object('project',c.project_id,'verse',c.verse_id,'entry',c.id,'content',s.content);
end $$;
create function public.decide_commentary_suggestion(p_reply bigint,p_accept boolean,p_seen text default null) returns bigint language plpgsql security invoker set search_path='' as $$
declare v jsonb; n jsonb;
begin
 if p_accept is null then raise exception 'Choose accept or decline' using errcode='22023';end if;
 v:=private.settle_commentary_suggestion(p_reply,p_accept,p_seen);
 if p_accept then
  n:=v->'content';
  perform public.studio_save_commentary((v->>'project')::bigint,(v->>'verse')::bigint,(v->>'entry')::bigint,n->>'style',n->>'title',n->>'body',n->'document',(n->>'end')::bigint,n->'notes');
  -- Footnotes the suggestion took out.
  delete from public.commentary_footnotes f where f.commentary_id=(v->>'entry')::bigint
   and not exists(select 1 from jsonb_to_recordset(n->'notes') as x(sort_order integer) where x.sort_order=f.sort_order);
 end if;
 return (v->>'entry')::bigint;
end $$;

do $$ declare f text; begin
 foreach f in array array['private.commentary_wording(bigint)','private.keep_commentary_suggestion(bigint,text,jsonb)','private.my_commentary_suggestion(bigint)','private.lock_own_waiting_suggestion(bigint,bigint,bigint)','private.settle_commentary_suggestion(bigint,boolean,text)',
  'public.withdraw_commentary_suggestion(bigint,bigint,bigint)','public.read_commentary_for_suggestion(bigint,bigint)','public.suggest_commentary_edit(bigint,bigint,text,text,text,text,text,jsonb,bigint,jsonb)','public.commentary_suggestions(bigint,bigint)','public.decide_commentary_suggestion(bigint,boolean,text)'] loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
  if f<>'private.commentary_wording(bigint)' then execute format('grant execute on function %s to authenticated',f);end if;
 end loop;
end $$;
commit;
