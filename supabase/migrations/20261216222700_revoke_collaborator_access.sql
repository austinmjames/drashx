-- Preserve the last-owner checks while making approved collaborator removals persist.
create or replace function private.guard_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  remaining integer;
begin
  -- A cascading project delete removes members after this trigger would
  -- otherwise refuse to drop the last owner. Depth 1 is a direct delete.
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.role = 'owner' then
      select count(*) into remaining
      from public.project_members m
      where m.project_id = old.project_id
        and m.role = 'owner'
        and m.user_id <> old.user_id;
      if remaining < 1 then
        raise exception 'project must keep an owner';
      end if;
    end if;
    -- In a BEFORE DELETE trigger NEW is null, which cancels the delete.
    return old;
  end if;

  if tg_op = 'UPDATE' and old.role = 'owner' and new.role is distinct from 'owner' then
    select count(*) into remaining
    from public.project_members m
    where m.project_id = old.project_id
      and m.role = 'owner'
      and m.user_id <> old.user_id;
    if remaining < 1 then
      raise exception 'project must keep an owner';
    end if;
  end if;

  return new;
end;
$$;
