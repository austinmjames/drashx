// Local-only, actual source SQL rehearsal. Never connects to hosted systems.
import {readFileSync,readdirSync} from 'node:fs';import assert from 'node:assert/strict';
const root=process.cwd();const sqlFile=process.env.DRASHX_DXT_LOCAL_SQL,mod=process.env.DRASHX_PGLITE_MODULE;
if(!sqlFile||!mod)throw Error('Set local release SQL and isolated PGlite module');
const {PGlite}=await import(mod);const db=new PGlite();
try{
await db.exec(readFileSync(root+'/supabase/tests/auth_stub.sql','utf8'));
for(const f of readdirSync(root+'/supabase/migrations').filter(x=>x.endsWith('.sql')).sort()) await db.exec(readFileSync(root+'/supabase/migrations/'+f,'utf8'));
const select=async(q)=> (await db.query(q)).rows;
const baseline=await select("select id,slug,title from public.works order by id");
const sql=readFileSync(sqlFile,'utf8');
await db.exec(sql);
const read=async()=>await select("select w.slug,e.id,e.expected_chapters,e.expected_units,e.expected_footnotes,e.rights_reviewed,e.published_at,(select count(*)::int from scripture_edition_units u where u.edition_id=e.id) units,(select count(*)::int from scripture_edition_footnotes f where f.edition_id=e.id) notes from scripture_edition_collections e join works w on w.id=e.work_id where w.slug='didache'");
const first=await read();assert.equal(first.length,1);assert.equal(first[0].units,100);assert.equal(first[0].notes,85);assert(first[0].rights_reviewed&&first[0].published_at);
await db.exec(sql);assert.deepEqual(await read(),first);
const rest=await select("select id,slug,title from public.works where slug<>'didache' order by id");assert.deepEqual(rest,baseline);
await db.exec("set role anon");
assert.equal((await read())[0].units,100);assert.equal((await read())[0].notes,85);
assert.equal((await select("select count(*)::int n from scripture_edition_unit_anchors where edition_id=(select e.id from scripture_edition_collections e join works w on w.id=e.work_id where w.slug='didache')"))[0].n,100);
await db.exec("reset role");
let altered=sql.replace('Owner-released public-domain English rendering','Altered public rendering');
assert.notEqual(altered,sql);
await assert.rejects(()=>db.exec(altered),/Existing translation differs|Edition metadata differs/);await db.exec('rollback');
assert.deepEqual(await read(),first);
console.log('PASS 100 units/85 notes/100 anchors, identical repeat, anonymous published reader access, all old works preserved, conflicting repeat rejected.');
}finally{await db.close()}
