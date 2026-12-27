/** Published edition source units retain their own address system. Never collapse
 * joined/split verses to a single string or manufacture original-language text. */
export type EditionAnchor = {
  osisId: string;
  ordinal: number;
  original: string;
  omitted: boolean;
};
export type EditionFootnote = {
  id: string;
  ordinal: number;
  label: string | null;
  title?: string | null;
  anchor?: string | null;
  sourceId?: string | null;
  type: string;
  body: string;
  sources: string[];
};
export type EditionUnit = {
  id: string;
  number: number;
  ref: string;
  body: string;
  alignment: "mapped" | "variant";
  variantNote: string | null;
  anchors: EditionAnchor[];
  notes: EditionFootnote[];
};
export type EditionChapter = {
  edition: { slug: string; title: string; license: string; attribution: string; sourceUrl: string };
  chapter: { key: string; label: string; heading: string | null; headingAnchors?: EditionAnchor[] };
  units: EditionUnit[];
};
const obj = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
const str = (value: unknown, max = 50000): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max && !value.includes("\0");
const nullable = (value: unknown, max: number): value is string | null => value === null || str(value, max);
const positive = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const slug = (value: unknown): value is string => str(value, 80) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const validOsis = (value: unknown): value is string => str(value, 100) && /^[\p{L}\p{N}-]+\.[1-9]\d*\.\d+[a-z]*$/u.test(value);
const url = (value: unknown): value is string => {
  if (!str(value, 4000)) return false;
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password && u.hostname !== "drive.google.com"; } catch { return false; }
};
const approvedLicense = (value: unknown): value is string => value === "public-domain" || value === "cc-by-4.0" || value === "cc-by-sa-4.0";
const sorts = <T extends { ordinal: number }>(values: T[]) => values.sort((a,b) => a.ordinal-b.ordinal);
const ordered = <T extends { ordinal: number }>(values: T[]) => values.every((value,i)=>value.ordinal===i+1);

/** Decode the public API as untrusted data. Fail the whole chapter if a unit,
 * note or canonical anchor cannot be represented without losing source content. */
export function decodeEditionChapter(value: unknown): EditionChapter | null {
  if (!obj(value) || !obj(value.edition) || !obj(value.chapter) || !Array.isArray(value.units) || !value.units.length || value.units.length > 2000) return null;
  const e = value.edition, c = value.chapter;
  if (!slug(e.slug) || !str(e.title,160) || !approvedLicense(e.license) || !str(e.attribution,8000) || !url(e.sourceUrl) ||
      !str(c.key,240) || !str(c.label,250) || !nullable(c.heading,10000)) return null;
  const headingAnchors:EditionAnchor[]=[];
  if(c.headingAnchors!==undefined){
    if(!Array.isArray(c.headingAnchors)||c.headingAnchors.length>128||(!c.heading&&c.headingAnchors.length))return null;
    const seen=new Set<string>();
    for(const anchor of c.headingAnchors){
      if(!obj(anchor)||!validOsis(anchor.osisId)||seen.has(anchor.osisId)||!positive(anchor.ordinal)||anchor.omitted!==false||!str(anchor.original))return null;
      seen.add(anchor.osisId);headingAnchors.push({osisId:anchor.osisId,ordinal:anchor.ordinal,original:anchor.original,omitted:false});
    }
    if(!ordered(sorts(headingAnchors)))return null;
  }
  const headingIds = new Set(headingAnchors.map(anchor=>anchor.osisId));
  const ids = new Set<string>(), nums = new Set<number>(), noteIds = new Set<string>();
  const units: EditionUnit[] = [];
  for (const raw of value.units) {
    if (!obj(raw) || !str(raw.id,240) || ids.has(raw.id) || !positive(raw.number) || nums.has(raw.number) ||
        !str(raw.ref,500) || !str(raw.body) || (raw.alignment !== "mapped" && raw.alignment !== "variant") ||
        !nullable(raw.variantNote,2000) || (raw.alignment === "variant" && !raw.variantNote) ||
        !Array.isArray(raw.anchors) || raw.anchors.length > 128 || !Array.isArray(raw.notes) || raw.notes.length > 500) return null;
    const anchors: EditionAnchor[] = [], seenAnchors = new Set<string>();
    for (const a of raw.anchors) {
      if (!obj(a) || !validOsis(a.osisId) || headingIds.has(a.osisId) || seenAnchors.has(a.osisId) || !positive(a.ordinal) ||
          typeof a.omitted !== "boolean" || (a.omitted ? a.original !== "" : !str(a.original))) return null;
      seenAnchors.add(a.osisId);
      anchors.push({osisId:a.osisId,ordinal:a.ordinal,original:a.original as string,omitted:a.omitted});
    }
    // A mapped unit needs at least one actual original-language/source passage.
    if (!ordered(sorts(anchors)) || (raw.alignment==="mapped" && !anchors.some(a=>!a.omitted))) return null;
    const notes: EditionFootnote[] = [];
    for (const n of raw.notes) {
      if (!obj(n) || !str(n.id,260) || noteIds.has(n.id) || !positive(n.ordinal) || !nullable(n.label,500) ||
          (n.title!==undefined&&!nullable(n.title,500)) || (n.anchor!==undefined&&!nullable(n.anchor,2000)) || (n.sourceId!==undefined&&!nullable(n.sourceId,260)) ||
          !str(n.type,100) || !str(n.body) || !Array.isArray(n.sources) || n.sources.length>200 ||
          !n.sources.every(s=>str(s,4000))) return null;
      noteIds.add(n.id);notes.push({id:n.id,ordinal:n.ordinal,label:n.label,title:n.title as string|null|undefined,anchor:n.anchor as string|null|undefined,sourceId:n.sourceId as string|null|undefined,type:n.type,body:n.body,sources:n.sources});
    }
    if(!ordered(sorts(notes)))return null;
    ids.add(raw.id);nums.add(raw.number);
    units.push({id:raw.id,number:raw.number,ref:raw.ref,body:raw.body,alignment:raw.alignment,variantNote:raw.variantNote,anchors,notes});
  }
  units.sort((a,b)=>a.number-b.number);
  return {edition:{slug:e.slug,title:e.title,license:e.license,attribution:e.attribution,sourceUrl:e.sourceUrl},chapter:{key:c.key,label:c.label,heading:c.heading,...(headingAnchors.length?{headingAnchors}:{})},units};
}

export type EditionDisplayAnchor = EditionAnchor & { firstUnitRef: string; repeat: boolean };
export type EditionDisplayUnit = Omit<EditionUnit, "anchors"> & { anchors: EditionDisplayAnchor[] };
/** Source-first display: every DXT unit appears once, even when several units
 * share an original anchor. The second occurrence references the first instead
 * of repeating the original or suggesting a new original verse exists. */
export function editionDisplayUnits(chapter: EditionChapter): EditionDisplayUnit[] {
  const first = new Map<string,string>();
  return chapter.units.map(unit => ({
    ...unit,
    anchors: unit.anchors.map(anchor=>{
      const earlier = first.get(anchor.osisId);
      if (!earlier) first.set(anchor.osisId,unit.ref);
      return {...anchor,firstUnitRef:earlier??unit.ref,repeat:earlier!==undefined};
    }),
  }));
}
