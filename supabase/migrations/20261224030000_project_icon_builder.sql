-- #415: keep the existing scalar project badge as a rollback-safe representation.
begin;
alter table public.project_badges add column icon_config jsonb;
alter table public.project_badges add constraint project_icon_config_checked check (icon_config is null or coalesce(
  jsonb_typeof(icon_config)='object' and octet_length(icon_config::text)<=2048 and
  (jsonb_typeof(icon_config->'frame')='string' and icon_config->>'frame' in ('squircle','book-spine','medallion','shield','soft-square','open-folio','folder','paper','diamond','hexagon','triangle','pentagon','scroll','arch','tag'))
  and (jsonb_typeof(icon_config->'palette')='string' and icon_config->>'palette' in ('midnight-navy','drashx-royal','warm-parchment','terracotta','forest-sage','plum-scholar','slate-graphite','gold-foil','dawn-gradient','emerald','crimson-library','vibrant-spectrum','fill-none','fill-blue','fill-violet','fill-teal','fill-gold','fill-slate','fill-white','fill-black','fill-peach','fill-rose','fill-mint','fill-sky','fill-lavender','fill-butter','fill-coral','fill-sand','fill-pink','fill-red','fill-orange','fill-green','fill-cyan','fill-purple','fill-neon-yellow','fill-neon-green','fill-neon-pink','fill-neon-cyan'))
  and (jsonb_typeof(icon_config->'texture')='string' and icon_config->>'texture' in ('none','fine-grain','linen','subtle-grid','topo-wave','radial-glow','double-border'))
  and (jsonb_typeof(icon_config->'emblem')='string' and icon_config->>'emblem' in ('none','open-scroll','scripture-book','quill-nib','olive-branch','menorah-light','compass-star','columns-arch','hourglass','scales','feather','key','leaf','magnifying-glass','crown-crest','flame','sparkle','cross','heart','sun','moon','globe','anchor','monogram'))
  and (jsonb_typeof(icon_config->'accent')='string' and icon_config->>'accent' in ('none','rim','pill','corner-spark','inner-emboss'))
  and (jsonb_typeof(icon_config->'overlayMode')='string' and icon_config->>'overlayMode' in ('emblem','monogram','hybrid'))
  and (jsonb_typeof(icon_config->'font')='string' and icon_config->>'font' in ('editorial-serif','modern-sans','hebrew-display','greek-classical','mono-archival'))
  and (jsonb_typeof(icon_config->'tracking')='string' and icon_config->>'tracking' in ('tight','normal','wide','editorial'))
  and (icon_config ?& array['schemaVersion','frame','palette','texture','emblem','accent','overlayMode','monogramText','font','fontWeight','tracking','badgeText','emblemScale'])
  and (icon_config - array['schemaVersion','frame','palette','texture','emblem','accent','overlayMode','monogramText','font','fontWeight','tracking','badgeText','emblemScale','customForeground'] = '{}'::jsonb)
  and (icon_config->'schemaVersion'='1'::jsonb)
  and (icon_config->'fontWeight' in ('400'::jsonb,'500'::jsonb,'600'::jsonb,'700'::jsonb,'800'::jsonb))
  and (jsonb_typeof(icon_config->'emblemScale')='number')
  and (case when jsonb_typeof(icon_config->'emblemScale')='number' then (icon_config->>'emblemScale')::numeric between 0.7 and 1.25 else false end)
  and (jsonb_typeof(icon_config->'monogramText')='string')
  and (char_length(icon_config->>'monogramText')<=16)
  and (icon_config->>'monogramText' !~ '[[:cntrl:]؜​‎‏‪-‮⁠-⁯﻿]')
  and (jsonb_typeof(icon_config->'badgeText')='string')
  and (char_length(icon_config->>'badgeText')<=16)
  and (icon_config->>'badgeText' !~ '[[:cntrl:]؜​‎‏‪-‮⁠-⁯﻿]')
  and ((not (icon_config ? 'customForeground') or (jsonb_typeof(icon_config->'customForeground')='string' and icon_config->>'customForeground' ~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$'))),false));
create table private.project_icon_builder_controls(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.project_icon_builder_controls default values;
alter table private.project_icon_builder_controls enable row level security;
revoke all on private.project_icon_builder_controls from public,anon,authenticated,service_role;
create function public.project_icon_builder_available() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from private.project_icon_builder_controls where singleton),false)
$$;
revoke all on function public.project_icon_builder_available() from public,anon,authenticated,service_role;
grant execute on function public.project_icon_builder_available() to authenticated;
create function private.guard_project_icon_config() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if new.icon_config is not distinct from old.icon_config and (new.shape,new.fill,new.symbol,new.ink,new.letter) is distinct from (old.shape,old.fill,old.symbol,old.ink,old.letter) then
   -- A legacy deployment changed the fallback explicitly. Do not keep showing stale artwork.
   new.icon_config:=null;
  end if;
  if new.icon_config is not distinct from old.icon_config then return new;end if;
 end if;
 if new.icon_config is not null and not public.project_icon_builder_available() then
  raise exception 'Project icon builder unavailable' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.guard_project_icon_config() from public,anon,authenticated,service_role;
create trigger guard_project_icon_config before insert or update on public.project_badges for each row execute function private.guard_project_icon_config();
-- Preserve exact legacy JSON shape when no recipe; reviewed public snapshots are immutable.
create or replace function private.project_public_badge(p_project bigint) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('shape',shape,'fill',fill,'symbol',symbol,'ink',ink,'letter',letter)
   || case when icon_config is not null then jsonb_build_object('icon_config',icon_config) else '{}'::jsonb end
 from public.project_badges where project_id=p_project
$$;
revoke all on function private.project_public_badge(bigint) from public,anon,authenticated,service_role;
commit;
