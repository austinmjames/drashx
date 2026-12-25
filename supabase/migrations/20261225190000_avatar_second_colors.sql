-- #332: avatars gain a beard color, a lip color, and second colors for clothes, hats and glasses.
-- Avatars saved before this stay valid, and so does the app that saved them. No stored avatar changes.
create or replace function private.valid_avatar_look(r jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare
 fields constant text[]:=array['face','skin','marks','age','blush','noseSize','hair','hairColor','beard','mustache','sidelocks','brows','browHeight','eyes','eyeSize','mouth','mouthSize','glasses','hat','hatColor','outfit','outfitColor','necklace','ears','extra','background'];
 added constant text[]:=array['beardColor','lipColor','glassesColor','glassesSecond','hatSecond','outfitSecond'];
begin
 if r is null or jsonb_typeof(r)<>'object' then return false;end if;
 return r ?& fields and r-fields-added='{}'::jsonb and ((r ?& added) or not (r ?| added))
  and not exists(select 1 from jsonb_each(r) e where jsonb_typeof(e.value)<>'string' or e.value#>>'{}' !~ '^[a-z0-9-]{1,24}$');
end $$;
