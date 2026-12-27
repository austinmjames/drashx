/** Apply an exact structural alignment review to a private draft, never
 * publish, grant rights, register an editable base, or change source content. */
import assert from "node:assert/strict";
const chunks=(rows,n=250)=>Array.from({length:Math.ceil(rows.length/n)},(_,i)=>rows.slice(i*n,(i+1)*n));
const count=async(db,sql,params)=>Number((await db.query(sql,params)).rows[0].n);

export async function applyStructuralAlignmentReview(db,review){
  assert.equal(review.state,"structural-alignment-review");
  assert.equal(review.editionSlug,"dxt-2026");
  assert.equal(review.rightsReviewed,false);assert.equal(review.published,false);
  assert(/^[0-9a-f]{64}$/.test(review.sourceSha256));
  assert(Array.isArray(review.units)&&review.units.length>0);
  assert.equal(new Set(review.units.map(u=>u.sourceUnitKey)).size,review.units.length);
  assert(review.units.every(u=>["mapped","variant"].includes(u.alignmentState)&&
    (u.alignmentState==="mapped"?u.variantNote===null:typeof u.variantNote==="string"&&u.variantNote.length>0)&&
    /^[0-9a-f]{64}$/.test(u.bodySha256)&&Array.isArray(u.nativeOsisIds)));
  await db.exec("begin");
  try{
    const {rows}=await db.query(`select e.id,e.expected_units,e.rights_reviewed,e.published_at,e.source_sha256
      from public.scripture_edition_collections e join public.works w on w.id=e.work_id
      where w.slug=$1 and e.edition_slug=$2 for update of e`,[review.work,review.editionSlug]);
    assert.equal(rows.length,1,"Existing draft edition required");
    const e=rows[0],id=e.id;
    assert.equal(e.source_sha256,review.sourceSha256,"Draft source hash mismatch");
    assert.equal(e.rights_reviewed,false);assert.equal(e.published_at,null);
    assert.equal(Number(e.expected_units),review.units.length);
    const cols='"sourceUnitKey" text,"sourceRef" text,"bodySha256" text,"nativeOsisIds" jsonb,"alignmentState" text,"variantNote" text';
    for(const part of chunks(review.units)){
      const payload=JSON.stringify(part);
      assert.equal(await count(db,`select count(*)::int n from jsonb_to_recordset($2::jsonb) x(${cols})
        join public.scripture_edition_units u on u.edition_id=$1 and u.source_unit_key=x."sourceUnitKey"
        and u.source_ref=x."sourceRef" and encode(sha256(convert_to(u.body,'UTF8')),'hex')=x."bodySha256"
        and ((u.alignment_state='review' and u.variant_note is null) or
          (u.alignment_state=x."alignmentState" and u.variant_note is not distinct from x."variantNote"))
        and x."nativeOsisIds"=coalesce((select jsonb_agg(v.osis_id order by a.ordinal)
          from public.scripture_edition_unit_anchors a join public.verses v on v.id=a.verse_id
          where a.edition_id=u.edition_id and a.source_unit_key=u.source_unit_key),'[]'::jsonb)
        and (x."alignmentState"='variant' or exists(select 1 from public.scripture_edition_unit_anchors a
          join public.verses v on v.id=a.verse_id where a.edition_id=u.edition_id and a.source_unit_key=u.source_unit_key
          and not v.omitted_in_base))`,[id,payload]),part.length,"Source wording, reference, anchors, or prior review changed");
      await db.query(`update public.scripture_edition_units u set alignment_state=x."alignmentState",variant_note=x."variantNote"
       from jsonb_to_recordset($2::jsonb) x(${cols}) where u.edition_id=$1 and u.source_unit_key=x."sourceUnitKey"
       and u.alignment_state='review'`,[id,payload]);
    }
    const mapped=await count(db,"select count(*)::int n from scripture_edition_units where edition_id=$1 and alignment_state='mapped'",[id]);
    const variants=await count(db,"select count(*)::int n from scripture_edition_units where edition_id=$1 and alignment_state='variant'",[id]);
    assert.equal(mapped,review.mapped);assert.equal(variants,review.variants);assert.equal(mapped+variants,review.units.length);
    assert.equal(await count(db,"select count(*)::int n from scripture_edition_collections where id=$1 and (rights_reviewed or published_at is not null)",[id]),0);
    await db.exec("commit");return {id,mapped,variants};
  }catch(error){await db.exec("rollback");throw error;}
}
