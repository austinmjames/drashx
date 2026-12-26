-- A member's analytics answer, kept with the account so another device does not ask again. (#388)
-- Only the member can read or change it. It goes with the account.
create table public.analytics_choices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  choice text not null check (choice in ('allow','decline')),
  notice_version smallint not null check (notice_version between 1 and 1000),
  chosen_at timestamptz not null
);
alter table public.analytics_choices enable row level security;
revoke all on public.analytics_choices from public, anon, authenticated;
grant select, insert, update on public.analytics_choices to authenticated;
create policy "Members read their own analytics choice" on public.analytics_choices for select to authenticated using (user_id = (select auth.uid()));
create policy "Members save their own analytics choice" on public.analytics_choices for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members change their own analytics choice" on public.analytics_choices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
comment on table public.analytics_choices is 'Whether a member allowed Google Analytics, for which wording, and when.';
