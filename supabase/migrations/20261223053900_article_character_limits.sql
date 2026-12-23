-- #282: author-level limits, not project/user-edited plan claims.
-- Staging/production activation is independent and disabled by default.
begin;
create table private.article_limit_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.article_limit_controls default values;
alter table private.article_limit_controls enable row level security;
revoke all on private.article_limit_controls from public,anon,authenticated,service_role;

create function private.article_limit_for_actor(p_actor uuid,p_project bigint) returns integer
language plpgsql stable security definer set search_path='' as $$
declare meta jsonb; expiry text;
begin
 if not coalesce((select enabled from private.article_limit_controls where singleton),false) then return 20000;end if;
 select to_jsonb(u)->'raw_app_meta_data' into meta from auth.users u where u.id=p_actor;
 -- This is the exact provider/admin-managed author entitlement. Do not use
 -- username eligibility, JWT metadata, profile data or a project-wide plan.
 expiry:=meta->>'drashx_author_pro_until';
 if expiry is not null and expiry ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' then
  begin
   if expiry::timestamptz>statement_timestamp() then return 150000; end if;
  exception when invalid_datetime_format or datetime_field_overflow then null;
  end;
 end if;
 -- Previously granted complimentary benefit is only for the verified owner
 -- editing the project they own, never another member or other projects.
 if meta->'drashx_pro_for_owned_projects'='true'::jsonb and exists(
  select 1 from public.projects p join public.project_members m on m.project_id=p.id
  where p.id=p_project and p.owner_id=p_actor and m.user_id=p_actor and m.role='owner'
 ) then return 150000;end if;
 return 50000;
end $$;
revoke all on function private.article_limit_for_actor(uuid,bigint) from public,anon,authenticated,service_role;
create function public.my_article_character_limit(p_project bigint) returns integer
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is not null and private.can_edit(p_project)
 then private.article_limit_for_actor(auth.uid(),p_project) else null end
$$;
revoke all on function public.my_article_character_limit(bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_article_character_limit(bigint) to authenticated;

-- ECMAScript trim characters explicitly, independent of database collation.
create function private.article_text_trim(p_text text) returns text
language sql immutable strict set search_path='' as $$
 select btrim(p_text, chr(9)||chr(10)||chr(11)||chr(12)||chr(13)||chr(32)||chr(160)||chr(5760)
 ||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)
 ||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279))
$$;
revoke all on function private.article_text_trim(text) from public,anon,authenticated,service_role;

-- Match the editor's canonical main text. Footnotes have separate bounds.
-- A forged short body with a long rendered body_doc cannot sidestep the cap.
create function private.article_doc_text(p_node jsonb,p_parent text,p_depth integer) returns text
language plpgsql immutable set search_path='' as $$
declare k text; children jsonb; result text;
begin
 if jsonb_typeof(p_node) is distinct from 'object' or p_depth>10 then raise exception 'Invalid article document' using errcode='22023';end if;
 k:=p_node->>'type'; children:=p_node->'content';
 if not coalesce(case p_parent
  when '' then k='doc'
  when 'doc' then k in ('paragraph','heading','bulletList','orderedList')
  when 'orderedList' then k='listItem'
  when 'bulletList' then k='listItem'
  when 'listItem' then k in ('paragraph','orderedList','bulletList')
  else k in ('text','hardBreak','footnoteReference')
 end,false) then raise exception 'Invalid article document' using errcode='22023';end if;
 if k in ('text','hardBreak','footnoteReference') then
  if children is not null then raise exception 'Invalid article document' using errcode='22023';end if;
  if k='text' then
   if jsonb_typeof(p_node->'text') is distinct from 'string' or p_node->>'text'='' then raise exception 'Invalid article text' using errcode='22023';end if;
   return p_node->>'text';
  end if;
  if k='hardBreak' then return chr(10);end if;
  if jsonb_typeof(p_node->'attrs'->'body') is distinct from 'string' or char_length(private.article_text_trim(p_node->'attrs'->>'body')) not between 1 and 12000 then raise exception 'Invalid article footnote' using errcode='22023';end if;
  return '';
 end if;
 if children is null then children:='[]'::jsonb; end if;
 if jsonb_typeof(children)<>'array' or (k in ('bulletList','orderedList') and jsonb_array_length(children)=0)
  or (k='listItem' and (children->0->>'type') is distinct from 'paragraph') then raise exception 'Invalid article document' using errcode='22023';end if;
 select coalesce(string_agg(private.article_doc_text(node,k,p_depth+1),case when k in ('paragraph','heading') then '' else chr(10) end order by ord),'')
 into result from jsonb_array_elements(children) with ordinality as a(node,ord);
 return result;
end $$;
revoke all on function private.article_doc_text(jsonb,text,integer) from public,anon,authenticated,service_role;

alter table public.chapter_intro_articles drop constraint chapter_intro_articles_body_check,
 add constraint chapter_intro_articles_body_check check(char_length(btrim(body)) between 1 and 150000 and octet_length(body)<=600000);

create function private.guard_article_length() returns trigger
language plpgsql security definer set search_path='' as $$
declare plan_cap integer; prior_count integer:=0; current_count integer; canonical text; nodes integer; notes integer;
begin
 if tg_op='UPDATE' then
  if new.body is not distinct from old.body and new.body_doc is not distinct from old.body_doc then return new;end if;
  prior_count:=char_length(private.article_text_trim(old.body));
 end if;
 -- Serialize an entitlement metadata update with the write. Row updates already
 -- lock the old article: the prior count comes from its current persisted OLD.
 perform 1 from auth.users where id=auth.uid() for share;
 plan_cap:=private.article_limit_for_actor(auth.uid(),new.project_id);
 current_count:=char_length(private.article_text_trim(new.body));
 if current_count<1 then raise exception 'Empty article text' using errcode='22023';end if;
 if current_count>least(150000,greatest(plan_cap,prior_count)) then
  raise exception 'Article character limit exceeded' using errcode='22023',detail=plan_cap::text||':'||prior_count::text;
 end if;
 if new.body_doc is not null then
  if octet_length(new.body_doc::text)>2250000 then raise exception 'Article document payload too large' using errcode='22023';end if;
  with recursive walk(n,depth) as (
   select new.body_doc,0 union all
   select item,w.depth+1 from walk w
   cross join lateral jsonb_array_elements(case when jsonb_typeof(w.n->'content')='array' then w.n->'content' else '[]'::jsonb end) a(item)
   where w.depth<11
  ), bounded as (select n,depth from walk limit 6001)
  select count(*),count(*) filter(where n->>'type'='footnoteReference') into nodes,notes from bounded;
  if nodes>6000 or notes>100 then raise exception 'Article document too complex' using errcode='22023';end if;
  canonical:=private.article_text_trim(private.article_doc_text(new.body_doc,'',0));
  if canonical is distinct from private.article_text_trim(new.body) then raise exception 'Article text does not match document' using errcode='22023';end if;
 end if;
 return new;
end $$;
revoke all on function private.guard_article_length() from public,anon,authenticated,service_role;
create trigger guard_article_length before insert or update of body,body_doc on public.chapter_intro_articles
 for each row execute function private.guard_article_length();
commit;
