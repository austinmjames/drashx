import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique,add column email_confirmed_at timestamptz");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 await db.exec("insert into public.chapters(book_id,number) select id,1 from public.books where slug='genesis';insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','בראשית' from public.chapters c join public.books b on b.id=c.book_id where b.slug='genesis'");
 await db.exec(await readFile("supabase/tests/individual_link_only_shares.sql","utf8"));
 console.log("Individual link-only shares SQL PASS");
}finally{await db.close();}
