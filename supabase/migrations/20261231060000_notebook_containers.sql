-- AUS-300: a notebook only holds notes. A note keeps its own passages and source.
-- Additive for running code: the functions of 20261228190500 keep their names and arguments,
-- so this can be applied before the new screens are live, and those screens can be rolled back.
begin;
create table private.research_notebooks (
 user_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null default gen_random_uuid(),
 title text not null check (char_length(btrim(title)) between 1 and 80),
 description text not null default '' check (char_length(description)<=300),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(user_id,id),
 unique(user_id,title)
);
alter table private.research_notebooks enable row level security;
revoke all on private.research_notebooks from public,anon,authenticated,service_role;

-- Every name already written on a note becomes a notebook, spelled as it was.
-- A note without a notebook is in the account's own "My notes".
insert into private.research_notebooks(user_id,title,created_at,updated_at)
select user_id,notebook,min(updated_at),max(updated_at) from private.research_notebook_notes where notebook<>'My notes' group by user_id,notebook;
alter table private.research_notebook_notes add column notebook_id uuid,
 add column source text not null default '' check (char_length(source)<=300),
 add foreign key(user_id,notebook_id) references private.research_notebooks(user_id,id);
update private.research_notebook_notes n set notebook_id=b.id from private.research_notebooks b where b.user_id=n.user_id and b.title=n.notebook;
do $$begin
 if exists(select 1 from private.research_notebook_notes where notebook<>'My notes' and notebook_id is null) then raise exception 'a note lost its notebook';end if;
end $$;
alter table private.research_notebook_notes drop column notebook;
create index research_notebook_notes_container on private.research_notebook_notes(user_id,notebook_id,updated_at desc,id desc);

-- The notebooks with how many notes each holds. The row without an id is "My notes".
create function public.my_research_notebooks()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'unfiled',(select count(*) from private.research_notebook_notes where user_id=auth.uid() and notebook_id is null),
  'notebooks',coalesce((select jsonb_agg(to_jsonb(b) order by lower(b.title),b.title) from (
   select n.id,n.title,n.description,(select count(*) from private.research_notebook_notes c where c.user_id=n.user_id and c.notebook_id=n.id) notes
   from private.research_notebooks n where n.user_id=auth.uid() order by lower(n.title),n.title limit 1000) b),'[]'::jsonb))
 where private.community_actor_allowed()
$$;
-- A client-made id makes a retry after a lost reply safe.
create function public.save_my_research_notebook(p_id uuid,p_title text,p_description text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b private.research_notebooks%rowtype;name text:=btrim(p_title);previous_name text;
begin
 if not private.community_actor_allowed() or p_id is null or name is null or char_length(name) not between 1 and 80
 or p_description is null or char_length(p_description)>300 then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('research-notebooks:'||auth.uid()::text,0));
 if name='My notes' or exists(select 1 from private.research_notebooks where user_id=auth.uid() and title=name and id<>p_id) then return jsonb_build_object('problem','taken');end if;
 if not exists(select 1 from private.research_notebooks where user_id=auth.uid() and id=p_id)
  and (select count(*) from private.research_notebooks where user_id=auth.uid())>=200 then return jsonb_build_object('problem','full');end if;
 -- Lock the existing container before touching notes; a legacy editor
 -- holds the old title, so renaming must invalidate its note revision.
 select title into previous_name from private.research_notebooks where user_id=auth.uid() and id=p_id for update;
 insert into private.research_notebooks(user_id,id,title,description) values(auth.uid(),p_id,name,btrim(p_description))
 on conflict(user_id,id) do update set title=excluded.title,description=excluded.description,updated_at=now() returning * into b;
 if previous_name is not null and previous_name is distinct from name then
  update private.research_notebook_notes set revision=revision+1 where user_id=auth.uid() and notebook_id=p_id;
 end if;
 return jsonb_build_object('id',b.id,'title',b.title,'description',b.description);
end $$;
-- Never deletes a note: what the notebook held goes to "My notes".
create function public.delete_my_research_notebook(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not private.community_actor_allowed() or p_id is null then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('research-notebooks:'||auth.uid()::text,0));
 perform 1 from private.research_notebooks where user_id=auth.uid() and id=p_id for update;
 if not found then return false;end if;
 -- A stale note editor must not recreate the deleted container or erase
 -- the deliberate move to My notes. Preserve the note's body and edit time.
 update private.research_notebook_notes set notebook_id=null,revision=revision+1 where user_id=auth.uid() and notebook_id=p_id;
 delete from private.research_notebooks where user_id=auth.uid() and id=p_id;
 return true;
end $$;

-- p_unfiled: only "My notes". Otherwise p_notebook, or every note when it is null.
create function public.my_research_notes(p_query text,p_offset integer,p_notebook uuid,p_unfiled boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_agg(to_jsonb(r) order by r.updated_at desc,r.id desc) from (
  select n.id,n.notebook_id,coalesce(b.title,'My notes') notebook,n.title,n.reference,n.source,n.revision,n.updated_at
  from private.research_notebook_notes n left join private.research_notebooks b on b.user_id=n.user_id and b.id=n.notebook_id
  where n.user_id=auth.uid() and (case when p_unfiled then n.notebook_id is null else p_notebook is null or n.notebook_id=p_notebook end) and (p_query='' or
     strpos(lower(coalesce(b.title,'My notes')),lower(p_query))>0 or strpos(lower(n.title),lower(p_query))>0
     or strpos(lower(n.reference),lower(p_query))>0 or strpos(lower(n.source),lower(p_query))>0 or strpos(lower(n.body),lower(p_query))>0)
  order by n.updated_at desc,n.id desc limit 31 offset p_offset
 ) r),'[]'::jsonb)
 where private.community_actor_allowed() and p_query is not null and char_length(p_query)<=100
 and p_offset between 0 and 100000 and p_unfiled is not null
$$;
create or replace function public.my_research_notebook_note(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(r) from (select n.id,n.notebook_id,coalesce(b.title,'My notes') notebook,n.title,n.reference,n.source,n.body,n.revision,n.updated_at
  from private.research_notebook_notes n left join private.research_notebooks b on b.user_id=n.user_id and b.id=n.notebook_id
  where n.user_id=auth.uid() and n.id=p_id) r
 where private.community_actor_allowed()
$$;
create function public.save_my_research_note(p_id uuid,p_revision bigint,p_notebook uuid,p_title text,p_reference text,p_source text,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n private.research_notebook_notes%rowtype;
begin
 if not private.community_actor_allowed() or p_id is null or p_revision is null or p_revision<0
 or p_title is null or char_length(btrim(p_title)) not between 1 and 160
 or p_reference is null or char_length(p_reference)>160 or p_source is null or char_length(p_source)>300
 or p_body is null or char_length(p_body)>20000 then return null;end if;
 if p_notebook is not null then
  -- Held until the note is stored, so a delete in another tab cannot come between.
  perform 1 from private.research_notebooks where user_id=auth.uid() and id=p_notebook for key share;
  if not found then return null;end if;
 end if;
 if p_revision=0 then
  insert into private.research_notebook_notes(user_id,id,notebook_id,title,reference,source,body)
  values(auth.uid(),p_id,p_notebook,btrim(p_title),p_reference,p_source,p_body)
  on conflict(user_id,id) do nothing returning * into n;
 else
  update private.research_notebook_notes set notebook_id=p_notebook,title=btrim(p_title),
    reference=p_reference,source=p_source,body=p_body,revision=revision+1,updated_at=now()
  where user_id=auth.uid() and id=p_id and revision=p_revision returning * into n;
 end if;
 if not found then
  select * into n from private.research_notebook_notes where user_id=auth.uid() and id=p_id and revision=p_revision+1
     and notebook_id is not distinct from p_notebook and title=btrim(p_title) and reference=p_reference and source=p_source and body=p_body;
  if not found then return null;end if;
 end if;
 return to_jsonb(n)-'user_id'-'body'||jsonb_build_object('notebook',coalesce((select title from private.research_notebooks where user_id=auth.uid() and id=p_notebook),'My notes'));
end $$;

-- For screens built before this change.
create or replace function public.my_research_notebook_notes(p_query text,p_offset integer)
returns jsonb language sql stable security definer set search_path='' as $$ select public.my_research_notes(p_query,p_offset,null,false) $$;
create or replace function public.save_my_research_notebook_note(p_id uuid,p_revision bigint,p_notebook text,p_title text,p_reference text,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare name text:=btrim(p_notebook);container uuid;made jsonb;saved jsonb;
begin
 if not private.community_actor_allowed() or name is null or char_length(name) not between 1 and 80 then return null;end if;
 if name<>'My notes' then
  select id into container from private.research_notebooks where user_id=auth.uid() and title=name;
  if container is null then
   made:=public.save_my_research_notebook(gen_random_uuid(),name,'');container:=(made->>'id')::uuid;
   if container is null then return null;end if;
  end if;
 end if;
 saved:=public.save_my_research_note(p_id,p_revision,container,p_title,p_reference,
  coalesce((select source from private.research_notebook_notes where user_id=auth.uid() and id=p_id),''),p_body);
 -- A refused save leaves no empty notebook behind.
 if saved is null and made is not null then delete from private.research_notebooks where user_id=auth.uid() and id=container;end if;
 return saved;
end $$;
revoke all on function public.my_research_notebooks(),public.save_my_research_notebook(uuid,text,text),public.delete_my_research_notebook(uuid),public.my_research_notes(text,integer,uuid,boolean),public.save_my_research_note(uuid,bigint,uuid,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.my_research_notebooks(),public.save_my_research_notebook(uuid,text,text),public.delete_my_research_notebook(uuid),public.my_research_notes(text,integer,uuid,boolean),public.save_my_research_note(uuid,bigint,uuid,text,text,text,text) to authenticated;
commit;
