import "server-only";
import {createClient} from "@supabase/supabase-js";
import {findCatalogBook,publicReferenceVerse} from "@/lib/scripture";
import {supabaseEnv} from "@/lib/supabase/env";
import {normalizeStrongId} from "@/lib/strongs-lookup";
import {repairGlossSpacing} from "@/lib/gloss-spacing";
import {concordanceDictionary} from "@/lib/strong-concordance-catalog";
import type {StrongConcordancePage,ConcordanceForm} from "@/lib/strong-concordance";

const size=20;
const text=(value:unknown,max=1000)=>typeof value==="string"&&value.trim()&&value.length<=max?value.trim():null;
/** Only the already attributed canonical token index is queried; no project,
 * arbitrary lexicon join, corpus import, or guessed definition. */
export async function loadStrongConcordance(raw:unknown,after:number):Promise<StrongConcordancePage|null>{
 const id=normalizeStrongId(raw);
 if(!id||!Number.isSafeInteger(after)||after<0)return null;
 const language=id.startsWith("H")?"he":"grc",languageCode=language==="he"?"hbo":"grc",work=language==="he"?"tanakh":"nt";
 const dictionary=concordanceDictionary(id);
 const unavailable:StrongConcordancePage={id,language,indexed:false,forms:[],matches:[],next:null,dictionary};
 const {url,key,configured}=supabaseEnv();if(!configured)return unavailable;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const signal=AbortSignal.timeout(3000);
 const [references,metadata]=await Promise.all([
  db.rpc("reader_word_reference_page",{p_kind:"strong",p_term:id,p_language:languageCode,p_after:after}).abortSignal(signal).retry(false),
  db.from("verse_tokens").select("lexicon_id,lemma,root,gloss,verses!inner(chapters!inner(books!inner(works!inner(slug,language_code))))").eq("lexicon_id",id).eq("verses.chapters.books.works.slug",work).eq("verses.chapters.books.works.language_code",languageCode).order("verse_id").order("position").limit(24).abortSignal(signal).retry(false),
 ]);
 if(references.error)return unavailable;
 const rows=Array.isArray(references.data)?references.data:[];
 const matches:StrongConcordancePage["matches"]=[],seen=new Set<string>();
 for(const row of rows.slice(0,size)){
  const parts=/^([A-Za-z0-9]+)\.(\d{1,3})\.(\d{1,3})$/.exec(String(row.osis_id));
  if(!parts||seen.has(row.osis_id))continue;
  const book=findCatalogBook(parts[1]),chapter=Number(parts[2]),verse=Number(parts[3]);
  if(book?.work!==work||book.languageCode!==languageCode)continue;
  const canonical=publicReferenceVerse(book,chapter,verse);
  if(!canonical||canonical.osisId!==row.osis_id||canonical.omittedInBase)continue;
  seen.add(row.osis_id);
  matches.push({osisId:canonical.osisId,book:book.slug,title:book.title,chapter,verse,lang:language,
   original:canonical.original,translation:canonical.translation,translationTitle:book.translationTitle});
 }
 const forms:ConcordanceForm[]=[],known=new Set<string>();
 for(const row of metadata.error?[]:metadata.data??[]){
  if(row.lexicon_id!==id)continue;
  const form={lemma:text(row.lemma,200),root:text(row.root,200),gloss:repairGlossSpacing(text(row.gloss))};
  const fingerprint=JSON.stringify(form);
  if((form.lemma||form.root||form.gloss)&&!known.has(fingerprint)){known.add(fingerprint);forms.push(form);}
  if(forms.length===6)break;
 }
 const cursor=rows.length>size?Number(rows[size-1]?.id):null;
 return {id,language,indexed:true,forms,matches,dictionary,next:cursor!==null&&Number.isSafeInteger(cursor)&&cursor>after?cursor:null};
}
