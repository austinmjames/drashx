-- #72: link-only, per-item immutable snapshots. Separate from indexable
-- #141 publications and whole-project visibility. Every gate defaults off.
begin;
create table private.link_share_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.link_share_controls default values;
create table private.work_link_shares(
 id uuid primary key default gen_random_uuid(),
 project_id bigint not null references public.projects(id) on delete cascade,
 commentary_id bigint unique references public.commentaries(id) on delete cascade,
 article_id bigint unique references public.chapter_intro_articles(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 requested_owner uuid not null references auth.users(id) on delete cascade,
 approved_owner uuid references auth.users(id) on delete cascade,
 state text not null check(state in ('pending','shared','withdrawn')),
 revision bigint not null default 1 check(revision>0),
 source_hash text not null check(source_hash~'^[a-f0-9]{64}$'),
 title text not null check(char_length(btrim(title)) between 1 and 250),
 body text not null check(char_length(btrim(body)) between 1 and 150000),
 reference text not null check(char_length(reference) between 1 and 300),
 book_slug text,
 chapter_number integer,
 footnotes jsonb not null default '[]'::jsonb check(jsonb_typeof(footnotes)='array' and jsonb_array_length(footnotes)<=100),
 byline text check(byline is null or (char_length(btrim(byline)) between 1 and 80 and byline=btrim(byline) and byline!~'[[:cntrl:]]')),
 -- Optional explicit share labels; do not derive from a private user profile
 -- or project fields. The author and current owner consent to these exact tags.
 project_tag text check(project_tag is null or (char_length(project_tag) between 1 and 40 and project_tag~'^[[:alnum:]_]+$')),
 religion_tag text check(religion_tag is null or (char_length(religion_tag) between 1 and 40 and religion_tag~'^[[:alnum:]_]+$')),
 author_consented_at timestamptz not null default now(),
 shared_at timestamptz,
 check((commentary_id is null)<>(article_id is null)),
 check((state='shared' and approved_owner is not null and shared_at is not null) or (state<>'shared' and approved_owner is null and shared_at is null))
);
create index work_link_shares_project on private.work_link_shares(project_id,state);
create index work_link_shares_author on private.work_link_shares(author_id,state);
alter table private.link_share_controls enable row level security;
alter table private.work_link_shares enable row level security;
revoke all on private.link_share_controls,private.work_link_shares from public,anon,authenticated,service_role;
create function private.link_share_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.link_share_controls where singleton),false)
$$;
revoke all on function private.link_share_enabled() from public,anon,authenticated,service_role;
create function public.link_share_available() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and private.publication_actor_eligible(auth.uid()) and private.link_share_enabled()
$$;
revoke all on function public.link_share_available() from public,anon,authenticated,service_role;
grant execute on function public.link_share_available() to authenticated;
create function public.my_link_share(p_project bigint,p_kind text,p_source bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); source jsonb; s private.work_link_shares; current_owner uuid;
begin
 if caller is null or not private.publication_actor_eligible(auth.uid()) or not private.can_read(p_project) or p_kind not in ('commentary','article') then return null;end if;
 source:=private.work_publication_source(p_kind,p_source);
 if source is null or (source->>'project_id')::bigint is distinct from p_project then return null;end if;
 select owner_id into current_owner from public.projects where id=p_project;
 if caller is distinct from current_owner and caller is distinct from (source->>'author_id')::uuid then return null;end if;
 select * into s from private.work_link_shares where project_id=p_project and ((p_kind='commentary' and commentary_id=p_source) or (p_kind='article' and article_id=p_source));
 return jsonb_build_object('enabled',private.link_share_enabled(),'can_author',caller=(source->>'author_id')::uuid,'can_owner',caller=current_owner,
 'revision',coalesce(s.revision,0),'state',coalesce(s.state,'none'),'id',s.id,'visible',exists(select 1 from private.visible_link_shares v where v.id=s.id),'source_hash',private.work_source_hash(source),
 'source',source-array['project_id','author_id'],'source_changed',s.id is not null and s.source_hash is distinct from private.work_source_hash(source),
 'snapshot',case when s.id is not null and s.state<>'withdrawn' then jsonb_build_object('title',s.title,'body',s.body,'reference',s.reference,'footnotes',s.footnotes,'byline',s.byline,'project_tag',s.project_tag,'religion_tag',s.religion_tag) end);
end $$;
revoke all on function public.my_link_share(bigint,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_link_share(bigint,text,bigint) to authenticated;
create function public.submit_link_share(p_project bigint,p_kind text,p_source bigint,p_revision bigint,p_source_hash text,p_byline text,p_project_tag text,p_religion_tag text,p_consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); source jsonb; s private.work_link_shares; current_owner uuid; named text; pt text; rt text; answer uuid;
begin
 if caller is null or not private.publication_actor_eligible(auth.uid()) or p_kind not in ('commentary','article') or p_revision is null or p_revision<0 or p_consent is distinct from true or not private.link_share_enabled() or not private.can_read(p_project) or not private.invitation_confirmed_account(caller) or not public.has_current_legal_acceptance(caller) then return null;end if;
 select owner_id into current_owner from public.projects where id=p_project for no key update;
 if not found or not private.invitation_confirmed_account(current_owner) then return null;end if;
 if p_kind='commentary' then perform 1 from public.commentaries where id=p_source and project_id=p_project for share;
 else perform 1 from public.chapter_intro_articles where id=p_source and project_id=p_project for share;end if;
 if not found then return null;end if;
 source:=private.work_publication_source(p_kind,p_source);
 if source is null or (source->>'project_id')::bigint is distinct from p_project or (source->>'author_id')::uuid is distinct from caller or private.work_source_hash(source) is distinct from p_source_hash then return null;end if;
 named:=nullif(btrim(regexp_replace(coalesce(p_byline,''),'[[:space:]]+',' ','g')),'');
 pt:=nullif(btrim(p_project_tag),'');rt:=nullif(btrim(p_religion_tag),'');
 if char_length(named)>80 or named~'[[:cntrl:]]' or (pt is not null and (char_length(pt)>40 or pt!~'^[[:alnum:]_]+$')) or (rt is not null and (char_length(rt)>40 or rt!~'^[[:alnum:]_]+$')) then return null;end if;
 select * into s from private.work_link_shares where project_id=p_project and ((p_kind='commentary' and commentary_id=p_source) or (p_kind='article' and article_id=p_source)) for update;
 if found then
  if s.revision<>p_revision or s.author_id<>caller then return null;end if;
  -- Replacing a share creates a fresh opaque ID. Never silently republish new
  -- text at an old link that may have been copied or withdrawn.
  update private.work_link_shares set id=gen_random_uuid(),requested_owner=current_owner,approved_owner=case when caller=current_owner then current_owner end,
   state=case when caller=current_owner then 'shared' else 'pending' end,revision=revision+1,source_hash=p_source_hash,title=source->>'title',body=source->>'body',reference=source->>'reference',
   book_slug=source->>'book_slug',chapter_number=(source->>'chapter_number')::integer,footnotes=source->'footnotes',byline=named,project_tag=pt,religion_tag=rt,author_consented_at=now(),shared_at=case when caller=current_owner then now() end where id=s.id returning id into answer;
 else
  if p_revision<>0 then return null;end if;
  insert into private.work_link_shares(project_id,commentary_id,article_id,author_id,requested_owner,approved_owner,state,source_hash,title,body,reference,book_slug,chapter_number,footnotes,byline,project_tag,religion_tag,shared_at)
   values(p_project,case when p_kind='commentary' then p_source end,case when p_kind='article' then p_source end,caller,current_owner,case when caller=current_owner then current_owner end,case when caller=current_owner then 'shared' else 'pending' end,p_source_hash,source->>'title',source->>'body',source->>'reference',source->>'book_slug',(source->>'chapter_number')::integer,source->'footnotes',named,pt,rt,case when caller=current_owner then now() end) returning id into answer;
 end if;
 return answer;
end $$;
revoke all on function public.submit_link_share(bigint,text,bigint,bigint,text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.submit_link_share(bigint,text,bigint,bigint,text,text,text,text,boolean) to authenticated;
create function public.approve_link_share(p_id uuid,p_revision bigint,p_consent boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); s private.work_link_shares; source jsonb; pid bigint;
begin
 if caller is null or not private.publication_actor_eligible(auth.uid()) or p_revision is null or p_consent is distinct from true or not private.link_share_enabled() or not private.invitation_confirmed_account(caller) or not public.has_current_legal_acceptance(caller) then return false;end if;
 select project_id into pid from private.work_link_shares where id=p_id;
 if not found then return false;end if;
 perform 1 from public.projects where id=pid and owner_id=caller for no key update;
 if not found or not private.is_owner(pid) then return false;end if;
 select * into s from private.work_link_shares where id=p_id and project_id=pid for update;
 if not found or s.state<>'pending' or s.revision<>p_revision or s.requested_owner<>caller or not private.invitation_confirmed_account(s.author_id) then return false;end if;
 if s.commentary_id is not null then perform 1 from public.commentaries where id=s.commentary_id and project_id=pid for share;
 else perform 1 from public.chapter_intro_articles where id=s.article_id and project_id=pid for share;end if;
 if not found then return false;end if;
 source:=private.work_publication_source(case when s.commentary_id is not null then 'commentary' else 'article' end,coalesce(s.commentary_id,s.article_id));
 if source is null or (source->>'project_id')::bigint is distinct from pid or (source->>'author_id')::uuid is distinct from s.author_id or private.work_source_hash(source) is distinct from s.source_hash then return false;end if;
 update private.work_link_shares set state='shared',approved_owner=caller,shared_at=now(),revision=revision+1 where id=p_id;
 return true;
end $$;
revoke all on function public.approve_link_share(uuid,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.approve_link_share(uuid,bigint,boolean) to authenticated;
create function public.withdraw_link_share(p_id uuid,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); s private.work_link_shares;
begin
 if caller is null or not private.publication_actor_eligible(auth.uid()) or p_revision is null then return false;end if;
 select * into s from private.work_link_shares where id=p_id for update;
 if not found or s.revision<>p_revision or (s.author_id<>caller and not exists(select 1 from public.projects where id=s.project_id and owner_id=caller and private.is_owner(s.project_id))) then return false;end if;
 update private.work_link_shares set state='withdrawn',revision=revision+1,approved_owner=null,shared_at=null,byline=null,project_tag=null,religion_tag=null,body='Withdrawn',footnotes='[]' where id=p_id;
 return true;
end $$;
revoke all on function public.withdraw_link_share(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.withdraw_link_share(uuid,bigint) to authenticated;
-- Intentionally NOT part of visible_public_works, public-project lists, sitemap,
-- portfolio, search, likes, embeds, feeds, or normal manuscript authorization.
create view private.visible_link_shares as
 select s.id,s.title,s.body,s.reference,s.book_slug,s.chapter_number,s.footnotes,s.byline,s.shared_at,s.project_tag,s.religion_tag,
 case when s.commentary_id is not null then 'commentary' else 'article' end kind
 from private.work_link_shares s join public.projects p on p.id=s.project_id
 left join public.commentaries c on c.id=s.commentary_id
 left join public.chapter_intro_articles a on a.id=s.article_id
 where s.state='shared' and s.requested_owner=p.owner_id and s.approved_owner=p.owner_id
 and ((s.commentary_id is not null and c.project_id=s.project_id and c.author_id=s.author_id) or (s.article_id is not null and a.project_id=s.project_id and a.credit_author_id=s.author_id))
 and private.link_share_enabled() and private.invitation_confirmed_account(s.author_id) and private.invitation_confirmed_account(p.owner_id)
 and private.publication_actor_eligible(s.author_id) and private.publication_actor_eligible(p.owner_id);
revoke all on private.visible_link_shares from public,anon,authenticated,service_role;
create function public.read_link_share(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$select to_jsonb(s) from private.visible_link_shares s where s.id=p_id$$;
revoke all on function public.read_link_share(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_link_share(uuid) to anon,authenticated;
-- Author's own links remain withdrawable after leaving; do not show other
-- manuscript rows or project identity, and link-only items never enter feeds.
create function public.my_link_shares() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'kind',case when s.commentary_id is not null then 'commentary' else 'article' end,'title',s.title,'reference',s.reference,'state',s.state,'revision',s.revision,'visible',exists(select 1 from private.visible_link_shares v where v.id=s.id)) order by author_consented_at desc),'[]'::jsonb)
 from private.work_link_shares s where s.author_id=auth.uid() and private.publication_actor_eligible(auth.uid())
$$;
revoke all on function public.my_link_shares() from public,anon,authenticated,service_role;
grant execute on function public.my_link_shares() to authenticated;
-- A project owner's review inventory is independent of the author-only
-- account inventory; the owner can list all requests, collaborators only theirs.
create function public.project_link_shares(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'kind',case when s.commentary_id is not null then 'commentary' else 'article' end,'source_id',coalesce(s.commentary_id,s.article_id),'title',s.title,'reference',s.reference,'state',s.state,'revision',s.revision,'visible',exists(select 1 from private.visible_link_shares v where v.id=s.id)) order by author_consented_at desc),'[]'::jsonb)
 from private.work_link_shares s where s.project_id=p_project and private.publication_actor_eligible(auth.uid()) and private.can_read(p_project) and (private.is_owner(p_project) or s.author_id=auth.uid())
$$;
revoke all on function public.project_link_shares(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_link_shares(bigint) to authenticated;
commit;
