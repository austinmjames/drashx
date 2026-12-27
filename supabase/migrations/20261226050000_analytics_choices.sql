-- A member's analytics answer, kept with the account so another device does not ask again. (#388)
-- Only the member can read or change it. It goes with the account.
create table public.analytics_choices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  choice text not null check (choice in ('allow','basic','decline')),
  notice_version smallint not null check (notice_version between 1 and 1000),
  chosen_at timestamptz not null
);
-- A slow request, or another device, must not replace a later answer with an earlier one.
create function private.keep_latest_analytics_choice() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.chosen_at > now() + interval '5 minutes' then raise exception 'The answer is dated in the future.' using errcode = '22023'; end if;
  if tg_op = 'UPDATE' and (new.chosen_at < old.chosen_at or new.notice_version < old.notice_version) then return null; end if;
  return new;
end $$;
revoke all on function private.keep_latest_analytics_choice() from public, anon, authenticated;
create trigger keep_latest_analytics_choice before insert or update on public.analytics_choices for each row execute function private.keep_latest_analytics_choice();
alter table public.analytics_choices enable row level security;
revoke all on public.analytics_choices from public, anon, authenticated;
grant select, insert, update on public.analytics_choices to authenticated;
create policy "Members read their own analytics choice" on public.analytics_choices for select to authenticated using (user_id = (select auth.uid()));
create policy "Members save their own analytics choice" on public.analytics_choices for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members change their own analytics choice" on public.analytics_choices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
comment on table public.analytics_choices is 'Whether a member allowed Google Analytics, for which wording, and when.';
