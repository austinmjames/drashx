// Run in this checkout: PGLITE_MODULE=/path/to/pglite/dist/index.js node this-file
// No network, credentials, persistence, or real data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_MODULE).href);
const db = new PGlite();
const run = sql => db.exec(sql);
const read = name => readFileSync(name, "utf8");
const id = i => "'00000000-0000-4000-8000-00000000000"+i+"'";
const as = async (role, who) => {
  await run("reset role; set role "+role+"; set fixture.uid = "+(who ? id(who) : "''"));
};
const check = async (sql, expected) => assert.deepEqual((await db.query(sql)).rows, expected, sql);
const denied = sql => assert.rejects(run(sql), {code:"42501"});
const readProfile = h => "select public.read_public_profile('"+h+"') is not null as visible";
const search = q => "select handle from public.search_public_profiles('"+q+"')";
const agreement = (i,v) => "insert into public.legal_acceptances values ("+id(i)+",'privacy','"+v+"')";
const old = "2026-12-15.1", newer = "2026-12-16.fixture";
try {
  await run(`create role anon; create role authenticated;
    create schema private; create schema auth; grant usage on schema auth to authenticated,anon;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('fixture.uid',true),'')::uuid $$;
    create table public.legal_documents (slug text, version text, published_at timestamptz,
      title text, body text, requires_acceptance boolean, primary key(slug,version));
    create table public.legal_acceptances (user_id uuid, slug text, version text,
      primary key(user_id,slug,version));
    create table private.synthetic_analytics_choice (user_id uuid, opted_in boolean);
    create function private.touch_updated_at() returns trigger language plpgsql as $$
      begin new.updated_at := now(); return new; end $$;
    insert into auth.users values ${[1,2,3,4,5,6].map(i=>"("+id(i)+")").join(",")};
    insert into private.synthetic_analytics_choice values (${id(3)},true);`);
  await run(read("supabase/migrations/20261215170000_public_profile_drafts.sql"));
  await run(read("supabase/migrations/20261215202503_typed_reader_search.sql").split("create function public.search_project_writing")[0]);
  await run([agreement(1,old),agreement(2,old),agreement(6,old)].join(";"));
  const stamp = "2026-12-18 12:00:00+00";
  await run(`insert into public.public_profile_drafts
      (user_id,public_name,handle,bio,religion,show_religion,project_titles,show_projects,
       published,publication_consent_at,search_discoverable,updated_at)
    values (${id(1)},'Fixture Visible','fixture-first','','fixture private field',false,array['hidden'],false,true,'${stamp}',true,'${stamp}'),
      (${id(4)},'Fixture Ineligible','fixture-ineligible','','',false,'{}',false,true,'${stamp}',false,'${stamp}'),
      (${id(6)},'Fixture Unlisted','fixture-unlisted','','',false,'{}',false,true,'${stamp}',false,'${stamp}');`);
  const initial = (await db.query("select public.read_public_profile('fixture-first') as data")).rows;
  const compatibility=read("supabase/migrations/20261220140128_profile_publication_privacy_version.sql");
  const originalBody=(await db.query("select body from public.legal_documents where slug='privacy' and version=$1",[old])).rows[0].body;
  await run("update public.legal_documents set body=body||'unreviewed change' where slug='privacy'");
  await assert.rejects(run(compatibility),{code:"55000"});
  await run("rollback");
  await check("select count(*)::int as count from information_schema.columns where table_schema='public' and table_name='public_profile_drafts' and column_name='publication_privacy_version'",[{count:0}]);
  await db.query("update public.legal_documents set body=$1 where slug='privacy' and version=$2",[originalBody,old]);
  await run(compatibility);
  await check("select public.read_public_profile('fixture-first') as data",initial);
  await check(`select publication_privacy_version as version, publication_consent_at='${stamp}'::timestamptz as original_date,
    updated_at='${stamp}'::timestamptz as original_updated from public.public_profile_drafts where user_id=${id(1)}`,
    [{version:old,original_date:true,original_updated:true}]);
  await as("anon");
  await check(search("fixture"),[{handle:"fixture-first"}]);
  await denied("select * from public.public_profile_drafts");
  await as("authenticated",3);
  await denied(`insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at)
    values (${id(3)},'Opted in to analytics','fixture-analytics',true,'${stamp}')`);
  await as("authenticated",2);
  await run(`insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version)
    values (${id(2)},'Fresh Old','fixture-fresh',true,'${stamp}','forged')`);
  await check(`select publication_privacy_version as version,publication_consent_at>'${stamp}'::timestamptz as fresh
    from public.public_profile_drafts where user_id=${id(2)}`,[{version:old,fresh:true}]);
  await run("reset role");
  await run(`insert into public.legal_documents values ('privacy','${newer}','2026-12-16','Synthetic privacy','Fixture only',true);
    ${agreement(5,newer)}; ${agreement(1,newer)}`);
  await as("authenticated",5);
  const insert = version => `insert into public.public_profile_drafts (user_id,public_name,handle,published,publication_consent_at,publication_privacy_version)
    values (${id(5)},'Fixture Future','fixture-future',true,'${stamp}',${version ? "'"+version+"'" : "null"})`;
  await denied(insert(newer)); // exact legal acceptance still cannot activate unreviewed policy
  await as("anon");
  await check(readProfile("fixture-first"),[{visible:true}]);
  await check(search("fixture"),[{handle:"fixture-first"}]);
  await run("reset role");
  await run(`insert into private.profile_publication_policies
    select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex')
    from public.legal_documents where version='${newer}'`);
  await run(`update public.legal_documents set body='Unreviewed replacement' where version='${newer}'`);
  await as("authenticated",5);
  await denied(insert(newer));
  await run("reset role");
  await run(`update public.legal_documents set body='Fixture only' where version='${newer}'`);
  await as("authenticated",5);
  await denied(insert(old)); // stale form cannot publish at newer version
  await denied(insert(null));
  await run(insert(newer));
  await as("authenticated",1);
  await run(`update public.public_profile_drafts set publication_privacy_version='${newer}',publication_consent_at=now(),
    bio='updated' where user_id=${id(1)}`);
  await check(`select publication_privacy_version as version,publication_consent_at='${stamp}'::timestamptz as original_date
    from public.public_profile_drafts where user_id=${id(1)}`,[{version:old,original_date:true}]);
  await as("authenticated",6);
  await denied(`update public.public_profile_drafts set search_discoverable=true where user_id=${id(6)}`);
  await as("authenticated",1);
  await run(`update public.public_profile_drafts set published=false where user_id=${id(1)}`);
  await as("anon");
  await check(readProfile("fixture-first"),[{visible:false}]);
  await check(search("fixture"),[]);
  await as("authenticated",1);
  await run(`update public.public_profile_drafts set published=true,publication_consent_at='${stamp}',
    publication_privacy_version='${newer}' where user_id=${id(1)}`);
  await check(`select publication_privacy_version as version, publication_consent_at>'${stamp}'::timestamptz as fresh,
    search_discoverable from public.public_profile_drafts where user_id=${id(1)}`,
    [{version:newer,fresh:true,search_discoverable:false}]);
  await as("anon");
  await check(readProfile("fixture-first"),[{visible:true}]);
  await check(readProfile("fixture-future"),[{visible:true}]);
  await check(search("fixture"),[]);
  await run("reset role");
  await run(agreement(4,old));
  await as("anon");
  await check(readProfile("fixture-ineligible"),[{visible:false}]);
  console.log("Publication version migration and runtime SQL assertions passed.");
} finally {
  await db.close();
}
