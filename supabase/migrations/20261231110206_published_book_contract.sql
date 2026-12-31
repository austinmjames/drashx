-- AUS-284: optional, non-affiliate, owner-reviewed published-book listing.
-- Neither project cards nor the showcase have an application route yet.
-- Independent database controls default off. No export/billing changes.
begin;
create table private.published_book_controls(
 singleton boolean primary key default true check(singleton),
 project_links_enabled boolean not null default false,
 showcase_enabled boolean not null default false
);
insert into private.published_book_controls default values;

-- Direct US product detail URLs only; canonical URL stores no query, fragment,
-- credentials, redirect service, port, or affiliate identifier.
create function private.valid_published_book_url(p_url text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(char_length(p_url)=36 and p_url collate "C" ~ '^https://www\.amazon\.com/dp/[A-Z0-9]{10}$',false)
$$;
-- A reviewer supplies a stable work key (not an edition identifier) so several
-- formats of one manuscript cannot qualify as separate published books.
create function private.valid_published_book_work_key(p_key text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(char_length(p_key) between 1 and 120 and p_key collate "C" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$',false)
$$;

create table private.published_book_listings(
 project_id bigint primary key references public.projects(id) on delete cascade,
 revision bigint not null default 1 check(revision>0),
 configured_owner uuid,
 url text,
 title text,
 author_name text,
 blurb text,
 showcase_requested boolean not null default false,
 consented_at timestamptz,
 reviewed_at timestamptz,
 work_key text,
 check (
  (url is null and configured_owner is null and title is null and author_name is null and blurb is null
    and not showcase_requested and consented_at is null and reviewed_at is null and work_key is null)
  or
  (url is not null and private.valid_published_book_url(url) and configured_owner is not null
    and title is not null and char_length(btrim(title)) between 1 and 200
    and author_name is not null and char_length(btrim(author_name)) between 1 and 160
    and blurb is not null and char_length(blurb)<=600 and consented_at is not null
    and ((reviewed_at is null and work_key is null) or (reviewed_at is not null and private.valid_published_book_work_key(work_key))))
 )
);
create index published_book_showcase_review_idx on private.published_book_listings(url,reviewed_at desc,project_id) where showcase_requested and reviewed_at is not null;
alter table private.published_book_controls enable row level security;
alter table private.published_book_listings enable row level security;
revoke all on private.published_book_controls,private.published_book_listings from public,anon,authenticated,service_role;

create function private.published_book_links_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled() and coalesce((select project_links_enabled from private.published_book_controls where singleton),false)
$$;
create function private.published_book_showcase_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select private.published_book_links_enabled() and coalesce((select showcase_enabled from private.published_book_controls where singleton),false)
$$;

-- Read owner-specific state even when paused, so the owner can withdraw.
-- A transferred listing may not be read by a successor owner.
create function public.my_published_book(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'enabled',private.published_book_links_enabled(),
 'published',coalesce(s.published and s.consented_by=p.owner_id and s.consented_at is not null,false),
 'revision',coalesce(l.revision,0),
 'url',case when l.configured_owner=p.owner_id then l.url end,
 'title',case when l.configured_owner=p.owner_id then l.title end,
 'author_name',case when l.configured_owner=p.owner_id then l.author_name end,
 'blurb',case when l.configured_owner=p.owner_id then l.blurb end,
 'showcase_requested',coalesce(l.configured_owner=p.owner_id and l.showcase_requested,false),
 'reviewed',coalesce(l.configured_owner=p.owner_id and l.reviewed_at is not null,false))
 from public.projects p left join private.project_publications s on s.project_id=p.id
 left join private.published_book_listings l on l.project_id=p.id
 where p.id=p_project and p.owner_id=auth.uid() and private.is_owner(p.id) and private.identity_card_actor_allowed()
$$;

create function public.set_my_published_book(p_project bigint,p_revision bigint,p_opt_in boolean,p_url text,p_title text,
 p_author text,p_blurb text,p_showcase boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare owner uuid; snapshot private.project_publications%rowtype; oldrow private.published_book_listings%rowtype;
begin
 if p_revision is null or p_revision<0 or p_opt_in is null or p_showcase is null or not private.identity_card_actor_allowed() then return false; end if;
 -- Same lock order as project publication changes.
 select owner_id into owner from public.projects where id=p_project for no key update;
 if not found or owner is distinct from auth.uid() or private.is_owner(p_project) is not true then return false;end if;
 select * into snapshot from private.project_publications where project_id=p_project for share;
 select * into oldrow from private.published_book_listings where project_id=p_project for update;
 if coalesce(oldrow.revision,0)<>p_revision then return false;end if;
 if not p_opt_in then
  -- Withdrawal is available while paused and even if legal terms changed.
  if p_url is not null or p_title is not null or p_author is not null or p_blurb is not null or p_showcase then return false;end if;
  if oldrow.url is not null then
   update private.published_book_listings set revision=revision+1,configured_owner=null,url=null,title=null,author_name=null,blurb=null,
    showcase_requested=false,consented_at=null,reviewed_at=null,work_key=null where project_id=p_project;
  end if;
  return true;
 end if;
 if not private.published_book_links_enabled() or private.community_actor_allowed() is not true
  or snapshot.published is not true or snapshot.consented_by is distinct from owner or snapshot.consented_at is null
  or not private.valid_published_book_url(p_url) or p_title is null or char_length(btrim(p_title)) not between 1 and 200
  or char_length(p_title)>200 or p_author is null or char_length(btrim(p_author)) not between 1 and 160
  or char_length(p_author)>160 or p_blurb is null or char_length(p_blurb)>600
  or p_title ~ '[[:cntrl:]]' or p_author ~ '[[:cntrl:]]' or p_blurb ~ '[[:cntrl:]]'
 then return false;end if;
 -- Exact repeated save is idempotent; any changed public field or showcase
 -- consent invalidates the old review, and cannot silently re-publish.
 if oldrow.configured_owner=owner and oldrow.url=p_url and oldrow.title=btrim(p_title) and oldrow.author_name=btrim(p_author)
  and oldrow.blurb=btrim(p_blurb) and oldrow.showcase_requested=p_showcase then return true;end if;
 insert into private.published_book_listings(project_id,configured_owner,url,title,author_name,blurb,showcase_requested,consented_at)
 values(p_project,owner,p_url,btrim(p_title),btrim(p_author),btrim(p_blurb),p_showcase,now())
 on conflict(project_id) do update set revision=private.published_book_listings.revision+1,configured_owner=excluded.configured_owner,
 url=excluded.url,title=excluded.title,author_name=excluded.author_name,blurb=excluded.blurb,showcase_requested=excluded.showcase_requested,
 consented_at=excluded.consented_at,reviewed_at=null,work_key=null;
 return true;
end $$;

-- Trusted maintenance only, no Data API or service-role grant. A future admin
-- review flow needs a separately tested authorization and exact revision check.
create function private.review_published_book(p_project bigint,p_revision bigint,p_approve boolean,p_work_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare owner uuid; snapshot private.project_publications%rowtype; listing private.published_book_listings%rowtype;
begin
 if p_revision is null or p_revision<1 or p_approve is null
  or (p_approve and not private.valid_published_book_work_key(p_work_key))
  or (not p_approve and p_work_key is not null) then return false;end if;
 select owner_id into owner from public.projects where id=p_project for no key update;
 if not found then return false;end if;
 select * into snapshot from private.project_publications where project_id=p_project for share;
 select * into listing from private.published_book_listings where project_id=p_project for update;
 if not found or listing.revision<>p_revision or listing.configured_owner is distinct from owner or listing.url is null then return false;end if;
 if p_approve and (not private.published_book_links_enabled() or snapshot.published is not true
  or snapshot.consented_by is distinct from owner or snapshot.consented_at is null) then return false;end if;
 update private.published_book_listings set revision=revision+1,reviewed_at=case when p_approve then now() end,
 work_key=case when p_approve then p_work_key end where project_id=p_project;
 return true;
end $$;

-- Clear consent and payload on withdrawal/owner change rather than resurrecting
-- a prior listing automatically when the project becomes public again.
create function private.clear_published_book_on_publication() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='DELETE' or (old.published and (not new.published or old.consented_by is distinct from new.consented_by)) then
  update private.published_book_listings set revision=revision+1,configured_owner=null,url=null,title=null,author_name=null,blurb=null,
    showcase_requested=false,consented_at=null,reviewed_at=null,work_key=null where project_id=old.project_id and url is not null;
 end if;
 if TG_OP='DELETE' then return old;end if;return new;
end $$;
create trigger clear_published_book_on_publication after update of published,consented_by or delete on private.project_publications
 for each row execute function private.clear_published_book_on_publication();

-- Internal projection deliberately excludes private ids, consent and reviewer
-- identifiers. No generic project or export loader reads this view.
create view private.visible_published_books with (security_invoker=true) as
 select s.public_id,l.url,l.title,l.author_name,l.blurb,l.showcase_requested,l.work_key,l.reviewed_at
 from private.published_book_listings l join private.project_publications s on s.project_id=l.project_id
 join public.projects p on p.id=l.project_id
 where private.published_book_links_enabled() and s.published and s.consented_by=p.owner_id and s.consented_at is not null
 and l.configured_owner=p.owner_id and l.consented_at is not null and l.reviewed_at is not null
 and private.valid_published_book_url(l.url) and private.valid_published_book_work_key(l.work_key);
revoke all on private.visible_published_books from public,anon,authenticated,service_role;

create function public.read_public_project_book(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('public_id',public_id,'url',url,'title',title,'author_name',author_name,'blurb',blurb)
 from private.visible_published_books where public_id=p_public_id
$$;

-- A page and its discovery both use this projection. It returns NULL until
-- three reviewed distinct work keys AND product URLs are simultaneously public.
create function public.list_public_published_books() returns jsonb
language sql stable security definer set search_path='' as $$
 with by_url as (
  select distinct on(url) public_id,url,title,author_name,blurb,work_key,reviewed_at
   from private.visible_published_books where showcase_requested and private.published_book_showcase_enabled()
   order by url,reviewed_at desc,public_id
 ), by_work as (
  select distinct on(work_key) * from by_url order by work_key,reviewed_at desc,public_id
 ), cards as (
  select public_id,url,title,author_name,blurb from by_work order by reviewed_at desc,public_id limit 100
 )
 select case when count(*)>=3 then jsonb_agg(to_jsonb(cards) order by title,public_id) end from cards
$$;
revoke all on function private.valid_published_book_url(text),private.valid_published_book_work_key(text),
 private.published_book_links_enabled(),private.published_book_showcase_enabled(),
 public.my_published_book(bigint),public.set_my_published_book(bigint,bigint,boolean,text,text,text,text,boolean),
 private.review_published_book(bigint,bigint,boolean,text),private.clear_published_book_on_publication(),
 public.read_public_project_book(uuid),public.list_public_published_books() from public,anon,authenticated,service_role;
grant execute on function public.my_published_book(bigint),public.set_my_published_book(bigint,bigint,boolean,text,text,text,text,boolean) to authenticated;
grant execute on function public.read_public_project_book(uuid),public.list_public_published_books() to anon,authenticated;
commit;
