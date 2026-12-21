begin;
insert into auth.users(id) values('47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('47bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb');
insert into public.profiles(id,full_name,religion) values ('47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','Private full name','Jewish')
on conflict(id) do update set full_name=excluded.full_name,religion=excluded.religion;
set local role authenticated;
select set_config('request.jwt.claim.sub','47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
insert into public.public_profile_drafts(user_id,public_name,handle,religion,denomination,project_titles,interests,primary_language)
values('47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','Chosen Handle','qa-public','Christianity','Other write-in',array['An explicit title'],array['interfaith','peshat'],'he');
do $$ begin
 if public.read_public_profile('qa-public') is not null then raise exception 'Private draft returned publicly'; end if;
end $$;
do $$ begin
 begin
  update public.public_profile_drafts set published=true,publication_consent_at=now();
  raise exception 'Publication without privacy acceptance succeeded';
 exception when insufficient_privilege then null;
 end;
 if public.read_public_profile('qa-public') is not null then raise exception 'Profile visible before privacy acceptance'; end if;
end $$;
insert into public.legal_acceptances(user_id,slug,version) values ('47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','privacy','2026-12-15.1');
update public.public_profile_drafts set published=true,publication_consent_at=now(),publication_privacy_version='2026-12-15.1';
select set_config('request.jwt.claim.sub','47bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',true);
do $$ declare pub jsonb; begin
 if exists(select 1 from public.public_profile_drafts where handle='qa-public') then raise exception 'Other member can see draft'; end if;
 pub := public.read_public_profile('qa-public');
 if pub is null or pub->>'public_name' <> 'Chosen Handle' or pub->>'primary_language' <> 'he' then raise exception 'Public projection unexpectedly missing'; end if;
 if pub->>'religion' <> '' or pub->>'denomination' <> '' or pub->'project_titles' <> '[]'::jsonb then raise exception 'Private fields leaked'; end if;
 if pub ? 'user_id' or pub ? 'full_name' or pub ? 'email' or pub ? 'publication_consent_at' then raise exception 'Account data leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','47aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',true);
update public.public_profile_drafts set show_religion=true,show_denomination=false,show_projects=true,
  author_url='http://author.example.test', bookstore_url='https://books.example.test/author';
do $$ begin
  begin
    update public.public_profile_drafts set bookstore_url='javascript:alert(1)';
    raise exception 'Unsafe bookstore URL was accepted';
  exception when check_violation then null;
  end;
end $$;
set local role anon;
do $$ declare pub jsonb; begin
 pub:=public.read_public_profile('qa-public');
 if pub->>'religion' <> 'Christianity' or pub->>'denomination' <> '' or pub->'project_titles' <> '["An explicit title"]'::jsonb then raise exception 'Opt-in controls were not independent'; end if;
 if pub->>'author_url' <> 'http://author.example.test' or pub->>'bookstore_url' <> 'https://books.example.test/author' then raise exception 'Public profile omitted website or bookstore'; end if;
 if has_table_privilege('anon','public.public_profile_drafts','select') then raise exception 'Anon has draft grants'; end if;
end $$;
set local role authenticated;
update public.public_profile_drafts set published=false,publication_consent_at=null;
set local role anon;
do $$ begin
 if public.read_public_profile('qa-public') is not null then raise exception 'Unpublished page remains public'; end if;
end $$;
rollback;
