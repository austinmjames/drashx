-- #270: author-curated portfolio and separately consented aggregate counts.
-- All public facts are derived from currently visible approved snapshots.
begin;
create table private.profile_portfolio_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.profile_portfolio_controls default values;
create table private.profile_portfolios(
 user_id uuid primary key references auth.users(id) on delete cascade,
 selected uuid[] not null default '{}'::uuid[] check(cardinality(selected)<=50),
 show_works boolean not null default false,
 show_project_count boolean not null default false,
 show_commentary_count boolean not null default false,
 show_article_count boolean not null default false,
 revision bigint not null default 1
);
alter table private.profile_portfolio_controls enable row level security;
alter table private.profile_portfolios enable row level security;
revoke all on private.profile_portfolio_controls,private.profile_portfolios from public,anon,authenticated,service_role;
create function private.profile_portfolio_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.profile_portfolio_controls where singleton),false)
$$;
revoke all on function private.profile_portfolio_enabled() from public,anon,authenticated,service_role;

-- Private aggregate only: active project membership, attributed originals,
-- current edited translation rows, and distinct canonical verses.
create function public.my_profile_contribution_totals() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when private.publication_actor_eligible(auth.uid()) then jsonb_build_object(
  'projects',(select count(distinct project_id) from public.project_members where user_id=auth.uid()),
  'commentary',(select count(*) from public.commentaries where author_id=auth.uid()),
  'articles',(select count(*) from public.chapter_intro_articles where credit_author_id=auth.uid()),
  'translated_verses',(select count(distinct verse_id) from public.project_verse_translations where updated_by=auth.uid() and is_edited),
  'replies',(select count(*) from public.project_commentary_discussions where author_id=auth.uid())+
   (select count(*) from public.chapter_intro_notes where author_id=auth.uid())) end
$$;
revoke all on function public.my_profile_contribution_totals() from public,anon,authenticated,service_role;
grant execute on function public.my_profile_contribution_totals() to authenticated;

create function public.my_profile_portfolio(p_query text default '') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); pref private.profile_portfolios%rowtype; matching text;
begin
 if caller is null or not private.publication_actor_eligible(caller) then return null;end if;
 select * into pref from private.profile_portfolios where user_id=caller;
 matching:=left(btrim(coalesce(p_query,'')),100);
 return jsonb_build_object('enabled',private.profile_portfolio_enabled(),'revision',coalesce(pref.revision,0),
  'show_works',coalesce(pref.show_works,false),'show_project_count',coalesce(pref.show_project_count,false),
  'show_commentary_count',coalesce(pref.show_commentary_count,false),'show_article_count',coalesce(pref.show_article_count,false),
  'selected',coalesce(to_jsonb(pref.selected),'[]'::jsonb),
  'eligible',(select jsonb_build_object('projects',count(distinct s.project_id),'commentary',count(*) filter(where w.kind='commentary'),'articles',count(*) filter(where w.kind='article')) from private.visible_public_works w join private.work_publications s on s.id=w.id where s.author_id=caller),
  'candidates',coalesce((select jsonb_agg(to_jsonb(v) order by v.selected desc,v.published_at desc,v.id) from (
   select w.id,w.title,w.reference,w.byline,w.kind,w.published_at,
    coalesce(w.id=any(pref.selected),false) selected
   from private.visible_public_works w join private.work_publications s on s.id=w.id
   where s.author_id=caller and (w.id=any(pref.selected) or matching='' or strpos(lower(w.title),lower(matching))>0 or strpos(lower(w.reference),lower(matching))>0)
   order by selected desc,w.published_at desc,w.id limit 200) v),'[]'::jsonb));
end $$;
revoke all on function public.my_profile_portfolio(text) from public,anon,authenticated,service_role;
grant execute on function public.my_profile_portfolio(text) to authenticated;

create function public.save_my_profile_portfolio(p_revision bigint,p_selected uuid[],p_show_works boolean,p_show_project_count boolean,p_show_commentary_count boolean,p_show_article_count boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); current_state private.profile_portfolios%rowtype; saved_count integer;
begin
 if caller is null or p_revision is null or p_revision<0 or p_selected is null or cardinality(p_selected)>50
 or array_position(p_selected,null) is not null or p_show_works is null or p_show_project_count is null or p_show_commentary_count is null or p_show_article_count is null
 or (select count(distinct i) from unnest(p_selected) i)<>cardinality(p_selected) then return false;end if;
 -- Serialize first saves as well as updates on the actual author. Disabling
 -- the public projection and clearing all selections stays available.
 perform 1 from auth.users where id=caller for no key update;
 if (p_show_works or p_show_project_count or p_show_commentary_count or p_show_article_count or cardinality(p_selected)>0) and
   (not private.profile_portfolio_enabled() or not private.publication_actor_eligible(caller) or not public.has_current_legal_acceptance(caller)) then return false;end if;
 if (select count(*) from private.visible_public_works w join private.work_publications s on s.id=w.id where s.author_id=caller and w.id=any(p_selected))<>cardinality(p_selected) then return false;end if;
 select * into current_state from private.profile_portfolios where user_id=caller for update;
 if found then
  if current_state.revision<>p_revision then return false;end if;
  update private.profile_portfolios set selected=p_selected,show_works=p_show_works,show_project_count=p_show_project_count,
   show_commentary_count=p_show_commentary_count,show_article_count=p_show_article_count,revision=revision+1 where user_id=caller;
 else
  if p_revision<>0 then return false;end if;
  insert into private.profile_portfolios(user_id,selected,show_works,show_project_count,show_commentary_count,show_article_count)
  values(caller,p_selected,p_show_works,p_show_project_count,p_show_commentary_count,p_show_article_count);
 end if;
 get diagnostics saved_count=row_count;return saved_count=1;
end $$;
revoke all on function public.save_my_profile_portfolio(bigint,uuid[],boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.save_my_profile_portfolio(bigint,uuid[],boolean,boolean,boolean,boolean) to authenticated;

create function public.read_public_profile_portfolio(p_handle text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'works',case when p.show_works then coalesce((select jsonb_agg(jsonb_build_object(
    'id',w.id,'title',w.title,'reference',w.reference,'byline',w.byline,'kind',w.kind,'published_at',w.published_at) order by i.ordinality)
    from unnest(p.selected) with ordinality i(id,ordinality)
    join private.visible_public_works w on w.id=i.id join private.work_publications s on s.id=w.id
    where s.author_id=d.user_id),'[]'::jsonb) else '[]'::jsonb end,
  'projects',case when p.show_project_count then stats.projects end,
  'commentary',case when p.show_commentary_count then stats.commentary end,
  'articles',case when p.show_article_count then stats.articles end,
  -- No approved translation-publication source exists. Never derive a
  -- public metric from private editable project translation rows.
  'translated_verses',null)
 from public.public_profile_drafts d join private.profile_portfolios p on p.user_id=d.user_id
 cross join lateral (select count(distinct s.project_id) projects,count(*) filter(where w.kind='commentary') commentary,
   count(*) filter(where w.kind='article') articles from private.visible_public_works w join private.work_publications s on s.id=w.id
   where s.author_id=d.user_id) stats
 where d.handle=p_handle and d.published and d.publication_consent_at is not null
  and exists(select 1 from public.legal_acceptances a where a.user_id=d.user_id and a.slug='privacy' and a.version=d.publication_privacy_version)
  and private.profile_portfolio_enabled() and private.publication_actor_eligible(d.user_id)
$$;
revoke all on function public.read_public_profile_portfolio(text) from public,anon,authenticated,service_role;
grant execute on function public.read_public_profile_portfolio(text) to anon,authenticated;
commit;
