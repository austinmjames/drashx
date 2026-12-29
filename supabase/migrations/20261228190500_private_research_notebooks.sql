-- #161: account-owned research, never part of a project/publication/export.
-- No direct API table access, no collaborator or site-admin override.
begin;
create table private.research_notebook_notes (
 user_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 notebook text not null check (char_length(btrim(notebook)) between 1 and 80),
 title text not null check (char_length(btrim(title)) between 1 and 160),
 reference text not null default '' check (char_length(reference)<=160),
 body text not null check(char_length(body)<=20000),
 revision bigint not null default 1 check(revision>0),
 updated_at timestamptz not null default now(),
 primary key(user_id,id)
);
create index research_notebook_recent on private.research_notebook_notes(user_id,updated_at desc,id desc);
alter table private.research_notebook_notes enable row level security;
revoke all on private.research_notebook_notes from public,anon,authenticated,service_role;

-- Bounded list, deliberately excludes full note bodies; search text is literal.
create function public.my_research_notebook_notes(p_query text,p_offset integer)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_agg(to_jsonb(n) order by n.updated_at desc,n.id desc) from (
  select id,notebook,title,reference,revision,updated_at from private.research_notebook_notes
  where user_id=auth.uid() and (p_query='' or
     strpos(lower(notebook),lower(p_query))>0 or strpos(lower(title),lower(p_query))>0
     or strpos(lower(reference),lower(p_query))>0 or strpos(lower(body),lower(p_query))>0)
  order by updated_at desc,id desc limit 31 offset p_offset
 ) n),'[]'::jsonb)
 where private.community_actor_allowed() and p_query is not null and char_length(p_query)<=100
 and p_offset between 0 and 100000
$$;
create function public.my_research_notebook_note(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(n) from (select id,notebook,title,reference,body,revision,updated_at
  from private.research_notebook_notes where user_id=auth.uid() and id=p_id) n
 where private.community_actor_allowed()
$$;
-- Client-generated random note id gives safe retry after ambiguous network loss.
-- A stale revision is not allowed to overwrite a later save, even by the owner.
create function public.save_my_research_notebook_note(p_id uuid,p_revision bigint,p_notebook text,p_title text,p_reference text,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n private.research_notebook_notes%rowtype;
begin
 if not private.community_actor_allowed() or p_id is null or p_revision is null or p_revision<0
 or p_notebook is null or char_length(btrim(p_notebook)) not between 1 and 80
 or p_title is null or char_length(btrim(p_title)) not between 1 and 160
 or p_reference is null or char_length(p_reference)>160
 or p_body is null or char_length(p_body)>20000 then return null;end if;
 if p_revision=0 then
  insert into private.research_notebook_notes(user_id,id,notebook,title,reference,body)
  values(auth.uid(),p_id,btrim(p_notebook),btrim(p_title),p_reference,p_body)
  on conflict(user_id,id) do nothing returning * into n;
 else
  update private.research_notebook_notes set notebook=btrim(p_notebook),title=btrim(p_title),
    reference=p_reference,body=p_body,revision=revision+1,updated_at=now()
  where user_id=auth.uid() and id=p_id and revision=p_revision returning * into n;
 end if;
 if not found then
  select * into n from private.research_notebook_notes where user_id=auth.uid() and id=p_id
     and revision=p_revision+1 and notebook=btrim(p_notebook) and title=btrim(p_title) and reference=p_reference and body=p_body;
  if not found then return null;end if;
 end if;
 return to_jsonb(n)-'user_id'-'body';
end $$;
create function public.delete_my_research_notebook_note(p_id uuid,p_revision bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not private.community_actor_allowed() or p_id is null or p_revision is null or p_revision<1 then return false;end if;
 delete from private.research_notebook_notes where user_id=auth.uid() and id=p_id and revision=p_revision;
 return found;
end $$;
revoke all on function public.my_research_notebook_notes(text,integer),public.my_research_notebook_note(uuid),public.save_my_research_notebook_note(uuid,bigint,text,text,text,text),public.delete_my_research_notebook_note(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_research_notebook_notes(text,integer),public.my_research_notebook_note(uuid),public.save_my_research_notebook_note(uuid,bigint,text,text,text,text),public.delete_my_research_notebook_note(uuid,bigint) to authenticated;
commit;
