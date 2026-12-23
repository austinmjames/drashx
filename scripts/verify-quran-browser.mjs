// Local only: requires prepared source SQL and pinned source files, never connects to hosted DB.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import bundled from '@sparticuz/chromium';
const {DRASHX_PGLITE_MODULE,DRASHX_QURAN_SQL,DRASHX_QURAN_ARABIC,DRASHX_QURAN_ENGLISH_ZIP}=process.env;
if(!DRASHX_PGLITE_MODULE||!DRASHX_QURAN_SQL||!DRASHX_QURAN_ARABIC||!DRASHX_QURAN_ENGLISH_ZIP)throw Error('Use disposable PGlite and validated local Quran source files.');
const cairo=process.env.DRASHX_QURAN_EDITION==="cairo";
const {PGlite}=await import(DRASHX_PGLITE_MODULE),db=new PGlite();
let fixture,next,browser;let serial=Promise.resolve();
function anon(sql,args=[]){const task=serial.then(async()=>{await db.exec('begin; set local role anon');try{const r=await db.query(sql,args);await db.exec('commit');return r.rows;}catch(err){await db.exec('rollback');throw err;}});serial=task.catch(()=>{});return task;}
const textRecords=data=>new Map(data.toString('utf8').split('\n').map(line=>line.replace(/\r$/,'')).filter(line=>/^\d+\|\d+\|/.test(line)).map(line=>{const m=/^(\d+)\|(\d+)\|(.+)$/.exec(line);return [m[1]+':'+m[2],m[3]];}));
try{
 await db.exec(await readFile('supabase/tests/auth_stub.sql','utf8'));
 await db.exec("alter table auth.users add column if not exists email text unique,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}'::jsonb");
 for(const f of (await readdir('supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(await readFile('supabase/migrations/'+f,'utf8'));
 assert.equal((await anon("select count(*)::int n from public.works where slug='quran'"))[0].n,0);
 const bibleBefore=await anon("select w.slug,count(b.id)::int books from public.works w left join public.books b on b.work_id=w.id group by w.slug order by w.slug");
 const lds=process.env.DRASHX_BOM_1920_BUNDLE?JSON.parse(await readFile(process.env.DRASHX_BOM_1920_BUNDLE,'utf8')):null;
 if(lds){
  const bomSql=await readFile(process.env.DRASHX_BOM_1920_SQL,'utf8');assert.equal(createHash('sha256').update(bomSql).digest('hex'),'71da83592f7f84d493ab40b6819352c2066d6c0661c0fa60f3644ffdc475d3e6');await db.exec(bomSql);
  const bomRows=await anon("select b.slug book,c.slug chapter,t.language_code,t.direction,t.body from public.works w join public.sections b on b.work_id=w.id and b.parent_id is null join public.sections c on c.parent_id=b.id join public.section_texts t on t.section_id=c.id where w.slug='book-of-mormon-1920' order by b.sort_order,c.sort_order");
  assert.equal(bomRows.length,239);let i=0,count=0;for(const b of lds.books)for(const c of b.chapters){const r=bomRows[i++];assert.equal(r.book,b.slug);assert.equal(r.chapter,'chapter-'+c.number);assert.equal(r.language_code,'en');assert.equal(r.direction,'ltr');assert.equal(r.body,c.verses.map(v=>v.number+' '+v.text).join('\n\n'));count+=c.verses.length;}assert.equal(count,6604);
  await assert.rejects(()=>anon("update public.section_texts set body='forged' where section_id=(select min(s.id) from public.sections s join public.works w on w.id=s.work_id where w.slug='book-of-mormon-1920')"));
  await assert.rejects(()=>db.exec(bomSql));await db.exec('rollback');
  console.log('Combined schema: 1920 15 books / 239 chapters / 6604 exact passages; duplicate and anonymous write denied PASS');
 }
 const importSql=await readFile(DRASHX_QURAN_SQL,'utf8');
 assert.equal(createHash('sha256').update(importSql).digest('hex'),cairo?'3c8b3c5b42c0aded8a9fcdf0abd4ceda98a45097f82d747ef4a12e04dc17c8aa':'60e659ce19965b969766821a42975964a3281ebbdfbbbec8fa1bb4821bcd4bc0');
 await db.exec(importSql);
 const arabic=textRecords(await readFile(DRASHX_QURAN_ARABIC));
 const englishBytes=spawnSync('unzip',['-p',DRASHX_QURAN_ENGLISH_ZIP,'clearquran-allah-edition.txt'],{maxBuffer:2*1024*1024});
 assert.equal(englishBytes.status,0);const english=textRecords(englishBytes.stdout);assert.equal(arabic.size,6236);assert.equal(english.size,6236);
 const rows=await anon("select s.sort_order surah,a.sort_order ayah,t.language_code,t.direction,t.body,a.id from public.works w join public.sections s on s.work_id=w.id and s.parent_id is null join public.sections a on a.parent_id=s.id and a.work_id=w.id join public.section_texts t on t.section_id=a.id where w.slug='quran' order by s.sort_order,a.sort_order,t.language_code");
 assert.equal(rows.length,12472);
 for(const r of rows){const k=r.surah+':'+r.ayah;assert.equal(r.body,(r.language_code==='ar'?arabic:english).get(k),k+' '+r.language_code);assert.equal(r.direction,r.language_code==='ar'?'rtl':'ltr');}
 const meta=(await anon("select w.id,w.license,w.attribution,c.slug category from public.works w join public.categories c on c.id=w.category_id where w.slug='quran'"))[0];
 assert.equal(meta.category,'quran');assert(meta.attribution.includes(cairo?'Corpus Coranicum Project':'Tanzil Quran Text (Uthmani, Version 1.1)'));assert(meta.attribution.includes('October 9, 2026'));
 await db.exec('update private.section_translation_controls set enabled=true');
 assert.equal((await anon('select public.section_translation_capability($1) available',[rows[0].id]))[0].available,false);
 await assert.rejects(()=>anon("update public.section_texts set body='not allowed' where section_id=$1",[rows[0].id]));
 assert.equal((await anon("select count(*)::int n from public.books where work_id=$1",[meta.id]))[0].n,0);
 assert.deepEqual((await anon('select readable_units::int,english_units::int,languages from public.section_work_language_availability($1)',[[meta.id]]))[0],{readable_units:6236,english_units:6236,languages:['ar','en']});
 await assert.rejects(()=>db.exec(importSql));await db.exec('rollback');
 assert.deepEqual(await anon("select w.slug,count(b.id)::int books from public.works w left join public.books b on b.work_id=w.id where w.slug not in ('quran','book-of-mormon-1920') group by w.slug order by w.slug"),bibleBefore);assert.equal((await anon("select count(*)::int n from public.books b join public.works w on w.id=b.work_id where w.slug in ('quran','book-of-mormon-1920')"))[0].n,0);
 console.log('All 12,472 local stored text bodies byte-preserved, 114 surahs, 6,236 matched ayahs; anonymous read, no writes or editable base, no Bible book contamination, duplicate import rejected PASS');
 fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname.split('/').at(-1),eq=key=>url.searchParams.get(key)?.replace(/^eq\./,'');
 const send=(body,status=200)=>{if(req.headers.accept?.includes('object')&&Array.isArray(body))body=body[0]??null;return res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(body));};
 try{
  if(url.pathname==='/auth/v1/user')return send({message:'No user'},401);
  if(['read_section_path','section_work_language_availability','section_translation_capability'].includes(name)){
   let raw='';for await(const c of req)raw+=c;const args=JSON.parse(raw);
   if(name==='read_section_path')return send((await anon('select public.read_section_path($1,$2) result',[args.p_work_id,args.p_slugs]))[0].result);
   if(name==='section_work_language_availability')return send(await anon('select * from public.section_work_language_availability($1)',[args.p_work_ids]));
   return send((await anon('select public.section_translation_capability($1) available',[args.p_section]))[0].available);
  }
  if(name==='works'){
   if(url.searchParams.get('slug')?.startsWith('eq.'))return send(await anon('select id,slug,title,language_code,license,attribution from public.works where slug=$1',[eq('slug')]));
   return send(await anon("select w.id,w.slug,w.title,w.language_code,jsonb_build_array(jsonb_build_object('id',min(s.id))) sections from public.works w join public.sections s on s.work_id=w.id and s.parent_id is null group by w.id"));
  }
  if(name==='sections'){
   const offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||41);
   return send(await anon('select id,slug,title,kind from public.sections where work_id=$1 and parent_id is not distinct from $2::bigint order by sort_order,id offset $3 limit $4',[eq('work_id'),url.searchParams.get('parent_id')==='is.null'?null:eq('parent_id'),offset,limit]));
  }
  if(name==='section_texts'){
   const raw=url.searchParams.get('section_id')??'';
   if(raw.startsWith('in.(')){const ids=raw.slice(4,-1).split(',').map(Number);return send(await anon('select section_id,language_code,direction,body from public.section_texts where section_id=any($1::bigint[]) order by language_code',[ids]));}
   return send(await anon('select language_code,direction,body from public.section_texts where section_id=$1 order by language_code',[eq('section_id')]));
  }
  return send([]);
 }catch(err){console.error('fixture',name,err.message);return send({message:'Synthetic failure'},500);}
 });
 fixture.listen(Number(process.env.DRASHX_TEST_API_PORT||4986),'127.0.0.1');await once(fixture,'listening');
 const port=Number(process.env.DRASHX_TEST_PORT||4987),base='http://127.0.0.1:'+port,root=base+'/read/sections/quran';
 next=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:'1',DRASHX_PUBLIC_METRICS_ENABLED:'0',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:'+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'fixture'},stdio:'inherit'});
 for(let i=0;i<100;i++){try{if((await fetch(base+'/read/sections')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),'--disable-gpu','--disable-software-rasterizer']});
 for(const [width,scheme] of [[320,'dark'],[390,'light'],[768,'dark'],[1280,'light']]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});page.setDefaultTimeout(20000);
  await page.goto(base+'/browse?tradition=all');
  if(lds){await page.getByRole('link',{name:'Latter-day Saint',exact:true}).click();await page.getByRole('heading',{name:'Book of Mormon · 1920 edition',exact:true}).waitFor();await page.getByRole('link',{name:'1 Nephi',exact:true}).click();await page.getByRole('link',{name:'Chapter 1',exact:true}).click();const reader=page.getByRole('article',{name:'Section text'});await reader.waitFor();assert.equal(await reader.locator('[data-section-text-role="original"]').innerText(),lds.books[0].chapters[0].verses.map(v=>v.number+' '+v.text).join('\n\n').trim());assert.equal(await reader.locator('[data-section-text-role="translation"]').count(),0);await page.getByText(/BYU OpenScripture transcription/).first().waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.goto(base+'/read/sections/book-of-mormon-1830');await page.getByText('Page not found',{exact:true}).waitFor();await page.goto(base+'/read/sections/doctrine-and-covenants-1921');await page.getByText('Page not found',{exact:true}).waitFor();await page.goto(base+'/browse?tradition=all');await page.getByRole('link',{name:'Christianity',exact:true}).waitFor();console.log(width+' '+scheme+' 1920 LDS browse, original-only exact body, attribution, held editions absent, Bible collection present PASS');}
  await page.getByRole('link',{name:'Islam',exact:true}).click();
  await page.getByRole('heading',{name:cairo?'Quran · Cairo 1924':'Quran',exact:true}).waitFor();assert(page.url().startsWith(root));
  await page.getByRole('link',{name:cairo?/1\. al-Fatihah/:/1\. Al-Faatiha/}).click();await page.getByRole('list',{name:'Quran ayahs'}).waitFor();
  assert.equal(await page.getByRole('list',{name:'Quran ayahs'}).locator('li').count(),7);
  const first=page.getByRole('list',{name:'Quran ayahs'}).locator('li').first();
  assert.equal(await first.locator('section[lang="ar"][dir="rtl"] p').textContent(),arabic.get('1:1'));
  assert.equal(await first.locator('section[lang="en"][dir="ltr"] p').textContent(),english.get('1:1'));
  assert.equal(await page.getByRole('link',{name:/Start a translation project/}).count(),0);
  await page.getByRole('link',{name:cairo?'Corpus Coranicum Project':'Tanzil Project',exact:true}).waitFor();await page.getByRole('link',{name:'ClearQuran.com',exact:true}).waitFor();
  await first.getByRole('link',{name:'Ayah 1',exact:true}).click();await page.getByRole('heading',{name:'Ayah 1',exact:true}).waitFor();
  assert.equal(await page.getByRole('article',{name:'Section text'}).locator('section[lang="ar"][dir="rtl"] p').textContent(),arabic.get('1:1'));
  await page.goto(root+'/surah-2?page=2');await page.getByRole('list',{name:'Quran ayahs'}).waitFor();
  assert.equal(await page.getByRole('list',{name:'Quran ayahs'}).locator('li').count(),40);
  assert.equal(await page.getByRole('list',{name:'Quran ayahs'}).locator('li').first().locator('[lang="ar"] p').textContent(),arabic.get('2:41'));
  assert(await page.getByRole('link',{name:'Previous sections',exact:true}).isVisible());assert(await page.getByRole('link',{name:'Next sections',exact:true}).isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(width===390&&process.env.DRASHX_QURAN_SCREENSHOT)await page.screenshot({path:process.env.DRASHX_QURAN_SCREENSHOT});
  console.log(width+' '+scheme+' '+(cairo?'Cairo 1924':'Tanzil')+' Quran available-only Islam browse, exact RTL/LTR ayahs, source links, pagination, no editing, no overflow PASS');await page.close();
 }
}finally{await browser?.close();next?.kill();fixture?.close();await db.close();}
