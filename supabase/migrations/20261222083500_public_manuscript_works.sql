-- #141 Individual public manuscript snapshots. No public access to live
-- manuscript tables, private project slugs, reply threads, or author IDs.
begin;
create table private.work_publication_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.work_publication_controls default values;
create table private.work_publications(
 id uuid primary key default gen_random_uuid(),
 project_id bigint not null references public.projects(id) on delete cascade,
 commentary_id bigint unique references public.commentaries(id) on delete cascade,
 article_id bigint unique references public.chapter_intro_articles(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 requested_owner uuid not null references auth.users(id) on delete cascade,
 approved_owner uuid references auth.users(id) on delete cascade,
 status text not null check(status in ('pending','published','withdrawn')),
 revision bigint not null default 1,
 source_hash text not null check(source_hash~'^[a-f0-9]{64}$'),
 title text not null,
 body text not null,
 reference text not null,
 book_slug text,
 chapter_number integer,
 footnotes jsonb not null default '[]'::jsonb check(jsonb_typeof(footnotes)='array'),
 byline text,
 author_consented_at timestamptz not null default now(),
 published_at timestamptz,
 check((commentary_id is null)<>(article_id is null)),
 check(char_length(btrim(title)) between 1 and 250 and char_length(btrim(body)) between 1 and 150000),
 check(byline is null or (char_length(btrim(byline)) between 1 and 80 and byline=btrim(byline) and byline!~'[[:cntrl:]]')),
 check(status<>'published' or (approved_owner is not null and published_at is not null))
);
create index work_publications_project_lookup on private.work_publications(project_id,status);
create index work_publications_author_lookup on private.work_publications(author_id,status);
create index work_publications_chapter_lookup on private.work_publications(book_slug,chapter_number,status);
alter table private.work_publication_controls enable row level security;
alter table private.work_publications enable row level security;
revoke all on private.work_publication_controls,private.work_publications from public,anon,authenticated,service_role;
create function private.work_publication_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select private.project_publication_enabled() and coalesce((select enabled from private.work_publication_controls where singleton),false)
$$;
revoke all on function private.work_publication_enabled() from public,anon,authenticated,service_role;
create function private.publication_actor_eligible(p_user uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare suspended boolean;
begin
 if not private.invitation_confirmed_account(p_user) then return false;end if;
 if to_regclass('private.account_suspensions') is null then return true;end if;
 execute 'select exists(select 1 from private.account_suspensions where user_id=$1)' into suspended using p_user;
 return not coalesce(suspended,true);
end $$;
revoke all on function private.publication_actor_eligible(uuid) from public,anon,authenticated,service_role;
create function public.work_publication_available() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and private.publication_actor_eligible(auth.uid()) and private.work_publication_enabled()
$$;
revoke all on function public.work_publication_available() from public,anon,authenticated,service_role;
grant execute on function public.work_publication_available() to authenticated;

-- Build a bounded reading-text projection. No structured document references
-- or private URLs are copied; footnotes are explicitly included as text.
create function private.work_publication_source(p_kind text,p_id bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare source jsonb;
begin
 if p_kind='commentary' then
  select jsonb_build_object('project_id',c.project_id,'author_id',c.author_id,'title',
    coalesce(nullif(btrim(c.title),''),'Commentary on '||b.title||' '||ch.number||':'||v.number),
    'body',c.body,'reference',b.title||' '||ch.number||':'||v.number||case when ev.number is not null and ev.number<>v.number then '–'||ev.number else '' end,
    'book_slug',b.slug,'chapter_number',ch.number,
    'footnotes',coalesce((select jsonb_agg(jsonb_build_object('number',f.sort_order,'body',f.body) order by f.sort_order)
      from public.commentary_footnotes f where f.commentary_id=c.id),'[]'::jsonb))
  into source from public.commentaries c join public.verses v on v.id=c.verse_id
   join public.chapters ch on ch.id=v.chapter_id join public.books b on b.id=ch.book_id
   left join public.verses ev on ev.id=c.end_verse_id and ev.chapter_id=ch.id where c.id=p_id;
 elsif p_kind='article' then
  select jsonb_build_object('project_id',a.project_id,'author_id',a.credit_author_id,'title',coalesce(nullif(btrim(a.title),''),'Untitled article'),
   'body',a.body,'reference',case when a.scope='project' then 'Project article' when a.scope='parashah' then 'Parashah '||s.title
    when a.scope='chapter' then b.title||' '||ch.number else b.title end,
   'book_slug',b.slug,'chapter_number',coalesce(ch.number,case when s.range_start~'^[^.]+\.[0-9]{1,3}\.[0-9]{1,3}$'
      then split_part(s.range_start,'.',2)::integer end,(select min(c.number) from public.chapters c where c.book_id=b.id)),
   'footnotes',coalesce((select jsonb_agg(jsonb_build_object('number',ordinality,'body',n->'attrs'->>'body') order by ordinality)
     from jsonb_path_query(coalesce(a.body_doc,'{}'::jsonb),'strict $.** ? (@.type == "footnoteReference")') with ordinality as f(n,ordinality)
     where jsonb_typeof(n->'attrs'->'body')='string'),'[]'::jsonb))
  into source from public.chapter_intro_articles a left join public.chapters ch on ch.id=a.chapter_id
   left join public.sections s on s.id=a.section_id
   left join public.books b on b.id=coalesce(a.book_id,ch.book_id) or (a.scope='parashah' and b.work_id=s.work_id and b.osis_code=split_part(s.range_start,'.',1))
   where a.id=p_id and a.credit_author_id is not null;
 end if;
 if source is null or source->>'author_id' is null or char_length(coalesce(source->>'title','')) not between 1 and 250
   or char_length(btrim(coalesce(source->>'body',''))) not between 1 and (case when p_kind='article' then 150000 else 20000 end) or source->>'reference' is null
   or jsonb_array_length(source->'footnotes')>100 or octet_length(source::text)>1000000 then return null;end if;
 return source;
end $$;
revoke all on function private.work_publication_source(text,bigint) from public,anon,authenticated,service_role;
create function private.work_source_hash(p_source jsonb) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to(p_source::text,'UTF8')),'hex')
$$;
revoke all on function private.work_source_hash(jsonb) from public,anon,authenticated,service_role;
create function private.project_publication_is_visible(p_project bigint,p_owner uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.work_publication_enabled() and exists(select 1 from private.project_publications s join public.projects p on p.id=s.project_id
 where s.project_id=p_project and s.published and s.consented_by=p_owner and p.owner_id=p_owner)
$$;
revoke all on function private.project_publication_is_visible(bigint,uuid) from public,anon,authenticated,service_role;

-- The preview is only for source author/current owner who is a member.
-- The public route exposes a different, immutable minimal payload.
create function public.my_work_publication(p_project bigint,p_kind text,p_id bigint) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare caller uuid:=auth.uid(); owner_id uuid; author_id uuid; source jsonb; saved private.work_publications%rowtype;
begin
 if caller is null or not private.publication_actor_eligible(caller) or not private.can_read(p_project) or p_kind not in ('commentary','article') then return null;end if;
 source:=private.work_publication_source(p_kind,p_id);
 if source is null or (source->>'project_id')::bigint<>p_project then return null;end if;
 author_id:=(source->>'author_id')::uuid;
 select p.owner_id into owner_id from public.projects p where p.id=p_project;
 if caller<>owner_id and caller<>author_id then return null;end if;
 select * into saved from private.work_publications w where w.project_id=p_project and ((p_kind='commentary' and w.commentary_id=p_id) or (p_kind='article' and w.article_id=p_id));
 return jsonb_build_object('enabled',private.work_publication_enabled(),'project_visible',private.project_publication_is_visible(p_project,owner_id),
  'can_author',caller=author_id,'can_owner',caller=owner_id,'revision',coalesce(saved.revision,0),
  'state',coalesce(saved.status,'none'),'public_id',saved.id,
  'source',source-array['project_id','author_id'],'source_hash',private.work_source_hash(source),
  'snapshot',case when saved.id is not null and saved.status<>'withdrawn' then jsonb_build_object('title',saved.title,'body',saved.body,'reference',saved.reference,'footnotes',saved.footnotes,'byline',saved.byline) end,
  'source_changed',saved.id is not null and saved.source_hash<>private.work_source_hash(source));
end $$;
revoke all on function public.my_work_publication(bigint,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_work_publication(bigint,text,bigint) to authenticated;

-- Only the verified original author can submit a reviewed public snapshot.
-- A project owner who is also the original author can publish in one step.
-- Other members' work needs explicit owner approval of the same revision.
create function public.submit_work_publication(p_project bigint,p_kind text,p_id bigint,p_revision bigint,p_source_hash text,p_byline text) returns uuid
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); owner_id uuid; source jsonb; saved private.work_publications%rowtype; answer uuid; named text;
begin
 if caller is null or p_kind not in ('commentary','article') or p_revision is null or p_revision<0 or not private.can_read(p_project)
  or not private.publication_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) then return null;end if;
 select p.owner_id into owner_id from public.projects p where p.id=p_project for no key update;
 if not found or not private.project_publication_is_visible(p_project,owner_id) then return null;end if;
 if p_kind='commentary' then perform 1 from public.commentaries c where c.id=p_id and c.project_id=p_project for share;
 else perform 1 from public.chapter_intro_articles a where a.id=p_id and a.project_id=p_project for share;end if;
 source:=private.work_publication_source(p_kind,p_id);
 if source is null or (source->>'project_id')::bigint<>p_project or (source->>'author_id')::uuid<>caller or private.work_source_hash(source) is distinct from p_source_hash then return null;end if;
 named:=nullif(btrim(regexp_replace(coalesce(p_byline,''),'[[:space:]]+',' ','g')),'');
 if char_length(named)>80 or named~'[[:cntrl:]]' then return null;end if;
 select * into saved from private.work_publications w where w.project_id=p_project and ((p_kind='commentary' and w.commentary_id=p_id) or (p_kind='article' and w.article_id=p_id)) for update;
 if found then
  if saved.revision<>p_revision then return null;end if;
  update private.work_publications set author_id=caller,requested_owner=owner_id,approved_owner=case when caller=owner_id then owner_id end,
   status=case when caller=owner_id then 'published' else 'pending' end,revision=revision+1,source_hash=p_source_hash,
   title=source->>'title',body=source->>'body',reference=source->>'reference',book_slug=source->>'book_slug',chapter_number=(source->>'chapter_number')::integer,
   footnotes=source->'footnotes',byline=named,author_consented_at=now(),published_at=case when caller=owner_id then now() end where id=saved.id returning id into answer;
 else
  if p_revision<>0 then return null;end if;
  insert into private.work_publications(project_id,commentary_id,article_id,author_id,requested_owner,approved_owner,status,source_hash,title,body,reference,book_slug,chapter_number,footnotes,byline,published_at)
   values(p_project,case when p_kind='commentary' then p_id end,case when p_kind='article' then p_id end,caller,owner_id,case when caller=owner_id then owner_id end,
   case when caller=owner_id then 'published' else 'pending' end,p_source_hash,source->>'title',source->>'body',source->>'reference',source->>'book_slug',(source->>'chapter_number')::integer,source->'footnotes',named,case when caller=owner_id then now() end) returning id into answer;
 end if;
 return answer;
end $$;
revoke all on function public.submit_work_publication(bigint,text,bigint,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function public.submit_work_publication(bigint,text,bigint,bigint,text,text) to authenticated;

create function public.approve_work_publication(p_public_id uuid,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); saved private.work_publications%rowtype; source jsonb; project_id_found bigint;
begin
 if caller is null or p_revision is null or not private.publication_actor_eligible(caller) or not public.has_current_legal_acceptance(caller) then return false;end if;
 select w.project_id into project_id_found from private.work_publications w where w.id=p_public_id;
 if not found then return false;end if;
 perform 1 from public.projects p where p.id=project_id_found and p.owner_id=caller for no key update;
 if not found or not private.is_owner(project_id_found) or not private.project_publication_is_visible(project_id_found,caller) then return false;end if;
 select * into saved from private.work_publications w where w.id=p_public_id and w.project_id=project_id_found for update;
 if not found or saved.status<>'pending' or saved.revision<>p_revision or saved.requested_owner<>caller or not private.publication_actor_eligible(saved.author_id) then return false;end if;
 if saved.commentary_id is not null then perform 1 from public.commentaries c where c.id=saved.commentary_id for share;
 else perform 1 from public.chapter_intro_articles a where a.id=saved.article_id for share;end if;
 source:=private.work_publication_source(case when saved.commentary_id is not null then 'commentary' else 'article' end,coalesce(saved.commentary_id,saved.article_id));
 if source is null or (source->>'project_id')::bigint<>project_id_found or (source->>'author_id')::uuid<>saved.author_id or private.work_source_hash(source)<>saved.source_hash then return false;end if;
 update private.work_publications set status='published',approved_owner=caller,revision=revision+1,published_at=now() where id=p_public_id;return true;
end $$;
revoke all on function public.approve_work_publication(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.approve_work_publication(uuid,bigint) to authenticated;

-- The author can withdraw even after leaving, and even while activation is
-- paused. The current owner may also hide. No source content is deleted.
create function public.withdraw_work_publication(p_public_id uuid,p_revision bigint) returns boolean
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); saved private.work_publications%rowtype;
begin
 if caller is null or p_revision is null then return false;end if;
 select * into saved from private.work_publications w where w.id=p_public_id for update;
 if not found or saved.revision<>p_revision or (saved.author_id<>caller and not exists(select 1 from public.projects p where p.id=saved.project_id and p.owner_id=caller and private.is_owner(p.id))) then return false;end if;
 update private.work_publications set status='withdrawn',revision=revision+1,approved_owner=null,published_at=null,byline=null,body='Withdrawn',footnotes='[]' where id=p_public_id;return true;
end $$;
revoke all on function public.withdraw_work_publication(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.withdraw_work_publication(uuid,bigint) to authenticated;

create function public.my_work_publications() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'reference',w.reference,'state',w.status,'revision',w.revision,
   'visible',w.status='published' and private.project_publication_is_visible(w.project_id,w.approved_owner)) order by w.author_consented_at desc),'[]'::jsonb)
 from private.work_publications w where w.author_id=auth.uid()
$$;
revoke all on function public.my_work_publications() from public,anon,authenticated,service_role;
grant execute on function public.my_work_publications() to authenticated;
create function public.project_work_publications(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when private.can_read(p_project) then coalesce(jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'reference',w.reference,'state',w.status,'revision',w.revision,
  'kind',case when w.commentary_id is not null then 'commentary' else 'article' end,'source_id',coalesce(w.commentary_id,w.article_id)) order by w.author_consented_at desc),'[]'::jsonb) end
 from private.work_publications w where w.project_id=p_project and (w.author_id=auth.uid() or private.is_owner(p_project))
$$;
revoke all on function public.project_work_publications(bigint) from public,anon,authenticated,service_role;
grant execute on function public.project_work_publications(bigint) to authenticated;

-- Common public visibility predicate: project remains public under approving
-- owner and source author has not changed. Public content is the immutable
-- approved snapshot, never live text or current private display identity.
create view private.visible_public_works as
 select w.id,w.title,w.body,w.reference,w.book_slug,w.chapter_number,w.footnotes,w.byline,w.published_at,s.public_id project_public_id,
  case when w.commentary_id is not null then 'commentary' else 'article' end kind
 from private.work_publications w join private.project_publications s on s.project_id=w.project_id
 join public.projects p on p.id=w.project_id
 left join public.commentaries c on c.id=w.commentary_id
 left join public.chapter_intro_articles a on a.id=w.article_id
 where w.status='published' and w.approved_owner=p.owner_id and s.published and s.consented_by=p.owner_id
 and ((w.commentary_id is not null and c.project_id=w.project_id and c.author_id=w.author_id) or
      (w.article_id is not null and a.project_id=w.project_id and a.credit_author_id=w.author_id))
 and private.work_publication_enabled() and private.publication_actor_eligible(w.author_id) and private.publication_actor_eligible(p.owner_id);
revoke all on private.visible_public_works from public,anon,authenticated,service_role;
create function public.read_published_work(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$ select to_jsonb(w) from private.visible_public_works w where w.id=p_public_id $$;
create function public.list_public_project_works(p_public_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(w) order by w.published_at desc,w.id),'[]'::jsonb) from (
 select id,title,reference,byline,published_at,kind from private.visible_public_works where project_public_id=p_public_id order by published_at desc,id limit 200) w
$$;
create function public.list_public_chapter_works(p_book text,p_chapter integer) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(w) order by w.published_at desc,w.id),'[]'::jsonb) from (
 select id,title,reference,byline,published_at,kind from private.visible_public_works where book_slug=p_book and chapter_number=p_chapter order by published_at desc,id limit 50) w
$$;
create function public.public_work_sitemap_count() returns bigint language sql stable security definer set search_path='' as $$
 select count(*) from private.visible_public_works
$$;
create function public.public_work_sitemap(p_page integer) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(w) order by w.id),'[]'::jsonb) from (
 select id,published_at from private.visible_public_works where p_page between 1 and 50000 order by id limit 1000 offset (greatest(1,least(coalesce(p_page,1),50000))-1)::bigint*1000) w
$$;
revoke all on function public.read_published_work(uuid),public.list_public_project_works(uuid),public.list_public_chapter_works(text,integer),public.public_work_sitemap_count(),public.public_work_sitemap(integer) from public,anon,authenticated,service_role;
grant execute on function public.read_published_work(uuid),public.list_public_project_works(uuid),public.list_public_chapter_works(text,integer),public.public_work_sitemap_count(),public.public_work_sitemap(integer) to anon,authenticated;
commit;
