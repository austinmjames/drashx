// Node-only, used by server wrapper and offline catalog verification.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { ConcordanceLexeme } from "./strong-concordance-search";

export type CatalogLexeme = Omit<ConcordanceLexeme,"forms">;
export type CatalogFormRows = [string,string,string[]][];
const directory=join(process.cwd(),"data","concordance");
type FileName="lexemes.json.gz"|"forms-he.json.gz"|"forms-grc.json.gz";
type FileSpec={bytes:number;rawBytes:number;sha256:string;rawSha256:string};
type Manifest={schemaVersion:1;files:Record<FileName,FileSpec>};
const hash=(bytes:Buffer)=>createHash("sha256").update(bytes).digest("hex");
let manifest:Manifest|undefined;
function spec(name:FileName) {
  if(!manifest){
    const file=readFileSync(join(directory,"manifest.json"));
    if(file.length>4096)throw Error("Invalid concordance manifest");
    const value=JSON.parse(file.toString("utf8")) as Manifest;
    if(value.schemaVersion!==1||!value.files)throw Error("Invalid concordance manifest");
    manifest=value;
  }
  const s=manifest.files[name];
  if(!s||!Number.isSafeInteger(s.bytes)||s.bytes<1||s.bytes>2_000_000||
    !Number.isSafeInteger(s.rawBytes)||s.rawBytes<1||s.rawBytes>5_000_000||
    !/^[a-f0-9]{64}$/.test(s.sha256)||!/^[a-f0-9]{64}$/.test(s.rawSha256))throw Error("Invalid concordance file specification");
  return s;
}
function read(name:FileName):unknown {
  const s=spec(name),bytes=readFileSync(join(directory,name));
  if(bytes.length!==s.bytes||hash(bytes)!==s.sha256)throw Error("Concordance catalog integrity failure");
  const raw=gunzipSync(bytes,{maxOutputLength:s.rawBytes});
  if(raw.length!==s.rawBytes||hash(raw)!==s.rawSha256)throw Error("Concordance catalog integrity failure");
  return JSON.parse(raw.toString("utf8"));
}
export function readLexemeCatalog(){
  const data=read("lexemes.json.gz") as {sources:Array<{sha256:string}>;entries:CatalogLexeme[]};
  if(!Array.isArray(data.entries)||data.entries.length<10000||data.entries.length>20000||!Array.isArray(data.sources))throw Error("Invalid concordance lexemes");
  return data;
}
export function readFormCatalog(language:"he"|"grc"){
  const data=read(language==="he"?"forms-he.json.gz":"forms-grc.json.gz") as {source:{license:string};forms:CatalogFormRows};
  if(!data.source||!Array.isArray(data.forms)||data.forms.length>15000)throw Error("Invalid concordance forms");
  return data;
}
