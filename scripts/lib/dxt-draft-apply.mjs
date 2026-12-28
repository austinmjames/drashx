/** Apply a reviewed *draft plan* using a caller-provided database connection.
 * No network connection, publication, rights promotion, or base-edition change is
 * performed by this module. Values are sent as SQL parameters, never evaluated.
 * Run inside an explicit transaction via the test/owner-approved importer. */
import assert from "node:assert/strict";

const chunks=(rows,n=250)=>Array.from({length:Math.ceil(rows.length/n)},(_,i)=>rows.slice(i*n,(i+1)*n));
const count=async(db,sql,params)=>Number((await db.query(sql,params)).rows[0].n);
const same=(actual,expected,label)=>assert.equal(actual,expected,label);
const sourceTables=["scripture_edition_chapters","scripture_edition_units","scripture_edition_unit_anchors","scripture_edition_footnotes"];

export async function applyDraftPlan(db,plan){
  assert.equal(plan.editionSlug,"dxt-2026");
  assert.equal(plan.rightsReviewed,false);assert.equal(plan.published,false);
  assert(/^[0-9a-f]{64}$/.test(plan.sourceSha256));
  same(plan.chapters.length,plan.expectedChapters,"chapter count");
  same(plan.units.length,plan.expectedUnits,"unit count");
  same(plan.units.reduce((n,u)=>n+u.notes.length,0),plan.expectedFootnotes,"note count");
  assert(plan.units.every(u=>u.alignmentState==="review"),"No automatic approval");
  const lookup=await db.query("select id from public.works where slug=$1",[plan.work]);
  same(lookup.rows.length,1,"existing work required");
  const workId=lookup.rows[0].id;
  await db.exec("begin");
  try{
    const existing=await db.query("select * from public.scripture_edition_collections where work_id=$1 and edition_slug=$2 for update",[workId,plan.editionSlug]);
    let id,insert=false;
    if(existing.rows.length){
      const e=existing.rows[0];id=e.id;
      same(e.source_sha256,plan.sourceSha256,"Draft source hash mismatch");
      same(e.rights_reviewed,false,"Cannot overwrite rights-reviewed edition");
      same(e.published_at,null,"Cannot overwrite published edition");
      same(e.edition_title,plan.editionTitle,"Draft title mismatch");
      same(e.license,plan.license,"Draft license mismatch");
      same(e.source_url,plan.sourceUrl,"Draft source URL mismatch");
      same(e.attribution,plan.attribution,"Draft attribution mismatch");
      same(e.expected_chapters,plan.expectedChapters,"Draft expected chapters");
      same(e.expected_units,plan.expectedUnits,"Draft expected units");
      same(e.expected_footnotes,plan.expectedFootnotes,"Draft expected notes");
    }else{
      const row=await db.query(`insert into public.scripture_edition_collections
      (work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,[workId,plan.editionSlug,plan.editionTitle,plan.license,plan.attribution,plan.sourceUrl,plan.sourceSha256,plan.expectedChapters,plan.expectedUnits,plan.expectedFootnotes]);
      id=row.rows[0].id;insert=true;
    }
    const chapterColumns='"sourceChapterKey" text,"sourceBookKey" text,"chapterNumber" integer,label text,heading text';
    for(const part of chunks(plan.chapters)){
      const payload=JSON.stringify(part);
      if(insert)await db.query(`insert into public.scripture_edition_chapters(edition_id,source_chapter_key,source_book_key,chapter_number,label,heading)
        select $1,x."sourceChapterKey",x."sourceBookKey",x."chapterNumber",x.label,x.heading from jsonb_to_recordset($2::jsonb) as x(${chapterColumns})`,[id,payload]);
      same(await count(db,`select count(*)::int as n from jsonb_to_recordset($2::jsonb) as x(${chapterColumns})
        join public.scripture_edition_chapters c on c.edition_id=$1 and c.source_chapter_key=x."sourceChapterKey" and c.source_book_key=x."sourceBookKey" and c.chapter_number=x."chapterNumber" and c.label=x.label and c.heading is not distinct from x.heading`,[id,payload]),part.length,"Chapter content mismatch");
    }
    const unitColumns='"sourceUnitKey" text,"sourceChapterKey" text,"unitNumber" integer,"sourceRef" text,body text,"alignmentState" text';
    const anchors=[];const notes=[];
    for(const part of chunks(plan.units)){
      const payload=JSON.stringify(part.map(({proposal,notes,...unit})=>unit));
      if(insert)await db.query(`insert into public.scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state)
        select $1,x."sourceUnitKey",x."sourceChapterKey",x."unitNumber",x."sourceRef",x.body,x."alignmentState" from jsonb_to_recordset($2::jsonb) as x(${unitColumns})`,[id,payload]);
      same(await count(db,`select count(*)::int as n from jsonb_to_recordset($2::jsonb) as x(${unitColumns})
        join public.scripture_edition_units u on u.edition_id=$1 and u.source_unit_key=x."sourceUnitKey" and u.source_chapter_key=x."sourceChapterKey" and u.unit_number=x."unitNumber" and u.source_ref=x."sourceRef" and u.body=x.body and u.alignment_state=x."alignmentState" and u.variant_note is null`,[id,payload]),part.length,"Unit content mismatch");
      for(const unit of part){
        unit.proposal.nativeOsisIds.forEach((osis,i)=>anchors.push({key:unit.sourceUnitKey,osis,ordinal:i+1}));
        unit.notes.forEach(note=>notes.push({key:unit.sourceUnitKey,...note}));
      }
    }
    const anchorCols="key text,osis text,ordinal integer";
    for(const part of chunks(anchors)){
      const payload=JSON.stringify(part);
      if(insert)await db.query(`insert into public.scripture_edition_unit_anchors(edition_id,source_unit_key,verse_id,ordinal)
        select $1,x.key,v.id,x.ordinal from jsonb_to_recordset($2::jsonb) as x(${anchorCols}) join public.verses v on v.osis_id=x.osis`,[id,payload]);
      same(await count(db,`select count(*)::int as n from jsonb_to_recordset($2::jsonb) as x(${anchorCols}) join public.verses v on v.osis_id=x.osis
        join public.scripture_edition_unit_anchors a on a.edition_id=$1 and a.source_unit_key=x.key and a.verse_id=v.id and a.ordinal=x.ordinal`,[id,payload]),part.length,"Anchor mismatch or nonexistent native address");
    }
    const noteCols='key text,id text,ordinal integer,label text,title text,anchor text,"suppliedId" text,type text,body text,sources jsonb';
    for(const part of chunks(notes)){
      const payload=JSON.stringify(part);
      if(insert)await db.query(`insert into public.scripture_edition_footnotes(edition_id,source_unit_key,ordinal,source_note_key,label,title,anchor,supplied_note_id,note_type,body,sources)
        select $1,x.key,x.ordinal,x.id,x.label,x.title,x.anchor,x."suppliedId",x.type,x.body,x.sources from jsonb_to_recordset($2::jsonb) as x(${noteCols})`,[id,payload]);
      same(await count(db,`select count(*)::int as n from jsonb_to_recordset($2::jsonb) as x(${noteCols}) join public.scripture_edition_footnotes f on
        f.edition_id=$1 and f.source_unit_key=x.key and f.ordinal=x.ordinal and f.source_note_key=x.id and f.label is not distinct from x.label
        and f.title is not distinct from x.title and f.anchor is not distinct from x.anchor and f.supplied_note_id is not distinct from x."suppliedId"
        and f.note_type=x.type and f.body=x.body and f.sources=x.sources`,[id,payload]),part.length,"Footnote content mismatch");
    }
    const totals=[plan.chapters.length,plan.units.length,anchors.length,notes.length];
    for(let i=0;i<sourceTables.length;i++)same(await count(db,`select count(*)::int as n from public.${sourceTables[i]} where edition_id=$1`,[id]),totals[i],"Final draft count");
    await db.exec("commit");
    return {id,inserted:insert,chapters:totals[0],units:totals[1],anchors:totals[2],notes:totals[3]};
  }catch(error){await db.exec("rollback");throw error;}
}
