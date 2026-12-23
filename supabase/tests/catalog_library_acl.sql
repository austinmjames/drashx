-- Defense in depth: old Supabase-project default grants must not expose
-- retired catalog/library writes, including operations that bypass RLS.
begin;
do $$
declare relation text; client text; priv text; writes text[] := array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'];
begin
  if current_setting('server_version_num')::integer >= 170000 then writes := array_append(writes,'MAINTAIN'); end if;
  foreach relation in array array['categories','category_religions','user_library_items','user_library_prefs'] loop
    foreach client in array array['anon','authenticated'] loop
      foreach priv in array writes loop
        if has_table_privilege(client,'public.'||relation,priv) then raise exception 'catalog ACL write privilege remains: % % %',client,relation,priv; end if;
      end loop;
    end loop;
    foreach priv in array writes loop
      if not has_table_privilege('service_role','public.'||relation,priv) then raise exception 'service catalog privilege lost: % %',relation,priv; end if;
    end loop;
    if not has_table_privilege('authenticated','public.'||relation,'SELECT') or not has_table_privilege('service_role','public.'||relation,'SELECT') then raise exception 'catalog SELECT lost: %',relation; end if;
  end loop;
  if not has_table_privilege('anon','public.categories','SELECT') or not has_table_privilege('anon','public.category_religions','SELECT') then raise exception 'public catalog SELECT lost'; end if;
  if has_table_privilege('anon','public.user_library_items','SELECT') or has_table_privilege('anon','public.user_library_prefs','SELECT') then raise exception 'anonymous library rows exposed'; end if;
  foreach relation in array array['categories_id_seq','user_library_items_id_seq'] loop
    foreach client in array array['anon','authenticated'] loop
      foreach priv in array array['USAGE','UPDATE'] loop
        if has_sequence_privilege(client,'public.'||relation,priv) then raise exception 'write sequence grant remains: % % %',client,relation,priv; end if;
      end loop;
    end loop;
    if not has_sequence_privilege('service_role','public.'||relation,'USAGE') or not has_sequence_privilege('service_role','public.'||relation,'SELECT') then raise exception 'service sequence grant lost: %',relation; end if;
  end loop;
end $$;
insert into auth.users(id) values ('31000000-0000-4000-8000-000000000001'),('31000000-0000-4000-8000-000000000002');
set local role service_role;
insert into public.user_library_items(user_id,book_id,action)
  select '31000000-0000-4000-8000-000000000001',id,'exclude' from public.books where slug='genesis';
insert into public.user_library_items(user_id,book_id,action)
  select '31000000-0000-4000-8000-000000000002',id,'include' from public.books where slug='exodus';
insert into public.user_library_prefs(user_id,basis_religion) values ('31000000-0000-4000-8000-000000000001','Jewish'),('31000000-0000-4000-8000-000000000002','None');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','31000000-0000-4000-8000-000000000001',true);
do $$ begin
  if (select count(*) from public.user_library_items)<>1 or (select action from public.user_library_items)<>'exclude' then raise exception 'legacy library read changed or leaked'; end if;
  if (select count(*) from public.user_library_prefs)<>1 or (select basis_religion from public.user_library_prefs)<>'Jewish' then raise exception 'legacy preferences read changed or leaked'; end if;
  begin update public.user_library_items set action='include'; raise exception 'own library update was accepted'; exception when insufficient_privilege then null; end;
  begin delete from public.user_library_items; raise exception 'own library delete was accepted'; exception when insufficient_privilege then null; end;
  begin update public.user_library_prefs set basis_religion='None'; raise exception 'own preferences update was accepted'; exception when insufficient_privilege then null; end;
  begin insert into public.user_library_items(user_id,book_id,action) select auth.uid(),id,'include' from public.books where slug='leviticus'; raise exception 'own library insert was accepted'; exception when insufficient_privilege then null; end;
  begin truncate public.user_library_prefs; raise exception 'whole-table library truncate was accepted'; exception when insufficient_privilege then null; end;
  begin perform nextval('public.user_library_items_id_seq'); raise exception 'client advanced library sequence'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  if not exists(select 1 from public.categories) or not exists(select 1 from public.category_religions) then raise exception 'public catalog not readable'; end if;
  begin perform 1 from public.user_library_prefs; raise exception 'anonymous private library read was accepted'; exception when insufficient_privilege then null; end;
  begin delete from public.category_religions; raise exception 'anonymous catalog delete accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
