import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,legacyPrivate,oldPublished,follower,outsider,another]=Array.from({length:6},(_,i)=>"26000000-0000-4000-8000-00000000000"+(i+1));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const page=(handle,id=null)=>actor(id,()=>first("select public.read_public_profile($1) data",[handle])).then(r=>r.data);
const photo="data:image/webp;base64,AA==";
const privateBio="Private draft bio";
const hiddenFields=["bio","status","author_url","organization_name","organization_url","religion","denomination","primary_language"];
function assertHidden(pub){
 assert(pub);for(const key of hiddenFields)assert.equal(pub[key],"",key);
 assert.deepEqual(pub.project_titles,[]);assert.deepEqual(pub.interests,[]);assert.equal(pub.image_data,null);
 assert.equal(pub.avatar_style,null);assert.equal(pub.followers_count,null);assert.equal(pub.following_count,null);
}
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique, add column email_confirmed_at timestamptz");
 const files=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort();
 const migration=files.find(x=>x.endsWith("_profile_section_visibility.sql"));
 for(const f of files.filter(x=>x<migration))await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,legacyPrivate,oldPublished,follower,outsider,another]){
   await q("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,id+"@example.invalid"]);
   await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Account private name',now()) on conflict(id) do nothing",[id]);
   await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 const handles=Object.fromEntries(await Promise.all([owner,legacyPrivate,oldPublished,follower,another].map(async id=>[id,(await first("select handle from private.usernames where user_id=$1",[id])).handle])));
 const privacy=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
 const create=async(id,handle,published,bioPublic=false)=>actor(id,()=>q(`insert into public.public_profile_drafts
 (user_id,handle,public_name,bio,status,author_url,organization_name,organization_url,primary_language,interests,image_data,religion,denomination,project_titles,published,publication_consent_at,publication_privacy_version,search_discoverable,show_bio_public)
 values($1,$2,'Chosen public name',$3,'Private status','https://author.example','Private organization','https://organization.example','he',array['history'],$4,'Private religion','Private denom',array['Project title'],$5,case when $5 then now() else null end,case when $5 then $6 else null end,$5,$7)`,[id,handle,privateBio,photo,published,privacy,bioPublic]));
 await create(legacyPrivate,handles[legacyPrivate],false);await create(oldPublished,handles[oldPublished],true,true);
 const before=await page(handles[oldPublished]);assert.equal(before.bio,privateBio);assert.equal(before.image_data,photo);
 await db.exec(await readFile("supabase/migrations/"+migration,"utf8"));
 const preserved=await page(handles[oldPublished]);
 for(const [k,v] of Object.entries(before))assert.deepEqual(preserved[k],v,"legacy public field "+k);
 assert.equal(preserved.followers_count,null);assert.equal(preserved.following_count,null);
 assert.equal(await page(handles[legacyPrivate]),null);
 assert.equal((await first("select show_bio_public from public.public_profile_drafts where user_id=$1",[legacyPrivate])).show_bio_public,false);
 await create(owner,handles[owner],true);await create(follower,handles[follower],true);await create(another,handles[another],true);
 assertHidden(await page(handles[owner]));
 assertHidden(await page(handles[owner],owner));assertHidden(await page(handles[owner],outsider));
 await actor(owner,()=>q("update public.public_profile_drafts set show_bio_public=true,show_organization_website_public=true,show_photo_public=true,show_followers_public=true,show_religion=true where user_id=$1",[owner]));
 let pub=await page(handles[owner]);
 assert.equal(pub.bio,privateBio);assert.equal(pub.organization_name,"");assert.equal(pub.organization_url,"https://organization.example");assert.equal(pub.religion,"Private religion");assert.equal(pub.denomination,"");assert.equal(pub.image_data,photo);assert.equal(pub.followers_count,0);assert.equal(pub.following_count,null);
 assert.equal((await actor(outsider,()=>q("select * from public.public_profile_drafts where user_id=$1",[owner]))).length,0);
 assert.equal((await actor(outsider,()=>q("update public.public_profile_drafts set show_status_public=true where user_id=$1 returning user_id",[owner]))).length,0);
 await assert.rejects(actor(null,()=>q("select * from public.public_profile_drafts")),{code:"42501"});
 await q("update private.user_follow_controls set enabled=true");await q("update private.user_block_controls set enabled=true");
 await actor(follower,()=>q("select public.set_profile_follow($1,true)",[handles[owner]]));
 await actor(owner,()=>q("select public.set_profile_follow($1,true)",[handles[another]]));
 pub=await page(handles[owner],follower);assert.equal(pub.followers_count,1);assert.equal(pub.following_count,null);
 await actor(owner,()=>q("update public.public_profile_drafts set show_followers_public=false,show_following_public=true,show_bio_public=false,show_photo_public=false where user_id=$1",[owner]));
 pub=await page(handles[owner]);assert.equal(pub.followers_count,null);assert.equal(pub.following_count,1);assert.equal(pub.bio,"");assert.equal(pub.image_data,null);
 const saved=await actor(owner,()=>first("select bio,image_data from public.public_profile_drafts where user_id=$1",[owner]));
 assert.equal(saved.bio,privateBio);assert.equal(saved.image_data,photo);
 await actor(owner,()=>q("update public.public_profile_drafts set show_followers_public=true where user_id=$1",[owner]));
 await actor(follower,()=>q("select public.set_profile_follow($1,false)",[handles[owner]]));assert.equal((await page(handles[owner])).followers_count,0);
 await actor(follower,()=>q("select public.set_profile_follow($1,true)",[handles[owner]]));assert.equal((await page(handles[owner])).followers_count,1);
 await actor(owner,()=>q("select public.set_profile_block($1,true)",[handles[follower]]));assert.equal((await page(handles[owner],follower)).followers_count,0);
 assert.equal((await actor(follower,()=>first("select public.profile_follow_state($1) data",[handles[owner]]))).data,null);
 assert.deepEqual(await page(handles[owner],follower),await page(handles[owner]),"public is public, blocking is an interaction restriction");
 for(const key of ["user_id","full_name","email","publication_consent_at","show_bio_public","show_followers_public","follower_ids"])assert(!Object.hasOwn(pub,key));
 await q("update auth.users set email_confirmed_at=null where id=$1",[owner]);
 await assert.rejects(actor(owner,()=>q("update public.public_profile_drafts set show_status_public=true where user_id=$1",[owner])),{code:"42501"});
 await actor(owner,()=>q("update public.public_profile_drafts set show_followers_public=false where user_id=$1",[owner]));
 await q("update auth.users set email_confirmed_at=now() where id=$1",[owner]);
 await actor(owner,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[owner]));
 assert.equal(await page(handles[owner]),null);assert.equal(await page(handles[owner],follower),null);
 assert.equal((await actor(owner,()=>first("select my.followers,my.following from public.my_follow_counts() my"))).following,1);
 console.log("Profile section privacy exact migration: legacy preservation, new defaults, RLS, opt-ins/withdrawal, graph counts/unfollow/block and unpublished PASS");
}finally{await db.close();}
