-- #332: the new project icons: who can read, change and reset them, and what a value may be.
begin;
insert into auth.users (id) values
  ('11010000-0000-4000-8000-000000000001'),
  ('11010000-0000-4000-8000-000000000002'),
  ('11010000-0000-4000-8000-000000000003'),
  ('11010000-0000-4000-8000-000000000004'),
  ('11010000-0000-4000-8000-000000000005');
insert into public.projects (slug, title, owner_id) values
  ('icon-table-fixture', 'Badge fixture', '11010000-0000-4000-8000-000000000001'),
  ('other-icon-table-fixture', 'Other badge fixture', '11010000-0000-4000-8000-000000000005');
select set_config('drashx.icons.project',id::text,true) from public.projects where slug='icon-table-fixture';
select set_config('drashx.icons.other',id::text,true) from public.projects where slug='other-icon-table-fixture';
insert into public.project_members (project_id,user_id,role,access_level)
select current_setting('drashx.icons.project')::bigint, id, role, access_level from (values
  ('11010000-0000-4000-8000-000000000002'::uuid,'editor','full_editor'),
  ('11010000-0000-4000-8000-000000000003'::uuid,'viewer','read_only'),
  ('11010000-0000-4000-8000-000000000004'::uuid,'viewer','admin')) as m(id,role,access_level);

set local role authenticated;
select set_config('request.jwt.claim.sub','11010000-0000-4000-8000-000000000001',true);
insert into public.project_icons(project_id,shape,fill,symbol,letter) values
  (current_setting('drashx.icons.project')::bigint,'scroll','none','dove',null);
insert into public.project_icons(project_id,shape,fill,symbol,letter) values
  (current_setting('drashx.icons.project')::bigint,'circle','solid','letter','ש')
  on conflict (project_id) do update set shape=excluded.shape, fill=excluded.fill, symbol=excluded.symbol, letter=excluded.letter;

do $$ begin
  if (select letter from public.project_icons) is distinct from 'ש' then
    raise exception 'Owner customization was not persisted';
  end if;
  begin
    update public.project_icons set letter='AB';
    raise exception 'Multiple letters were accepted';
  exception when check_violation then null; end;
  begin
    update public.project_icons set accent='#ffffff';
    raise exception 'Something other than a plain name was accepted';
  exception when check_violation then null; end;
  begin
    update public.project_icons set symbol='<svg>',letter=null;
    raise exception 'Markup was accepted as a symbol';
  exception when check_violation then null; end;
end $$;

-- #415: new curated options and bounded Unicode storage, legacy letter restored.
do $$ declare glyph text; begin
  foreach glyph in array array['שָׁ','α','7','★','🔥','👩‍🔬','🇮🇱','&'] loop
    update public.project_icons set shape='hexagon',frame='laurel',symbol='letter',letter=glyph;
    if (select letter from public.project_icons) is distinct from glyph then raise exception 'Custom glyph not stored'; end if;
  end loop;
  foreach glyph in array array['AB','🔥🔥','<','format'||chr(8238)] loop
    begin
      update public.project_icons set letter=glyph;
      raise exception 'Unsupported custom glyph accepted: %',glyph;
    exception when check_violation then null; end;
  end loop;
  update public.project_icons set shape='circle',symbol='letter',letter='ש';
end $$;

do $$ declare member text; begin
  foreach member in array array[
    '11010000-0000-4000-8000-000000000002',
    '11010000-0000-4000-8000-000000000003',
    '11010000-0000-4000-8000-000000000004']
  loop
    perform set_config('request.jwt.claim.sub', member,true);
    if (select letter from public.project_icons) is distinct from 'ש' then
      raise exception 'Project member cannot see the owner’s customization';
    end if;
    update public.project_icons set accent='sparkle';
    if found then raise exception 'Non-owner could change project icon'; end if;
    delete from public.project_icons;
    if found then raise exception 'Non-owner could reset project icon'; end if;
  end loop;
end $$;
select set_config('request.jwt.claim.sub','11010000-0000-4000-8000-000000000005',true);
do $$ begin
  if exists (select 1 from public.project_icons) then raise exception 'Nonmember can see a project icon'; end if;
  begin
    insert into public.project_icons(project_id,shape,fill,symbol,letter) values
      (current_setting('drashx.icons.project')::bigint,'circle','none','star',null);
    raise exception 'Nonmember can write a project icon';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','11010000-0000-4000-8000-000000000001',true);
do $$ begin
  delete from public.project_icons where project_id=current_setting('drashx.icons.project')::bigint;
  if not found or exists (select 1 from public.project_icons) then
    raise exception 'Owner could not reset to the automatic badge';
  end if;
end $$;
set local role anon;
do $$ begin
  if has_table_privilege(current_user,'public.project_icons','SELECT') then
    raise exception 'Anonymous project icon access is granted';
  end if;
end $$;
rollback;
