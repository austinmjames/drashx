#!/usr/bin/env python3
"""Validate official HadeethEnc snapshots offline. No database/network access.
Retains all source CSV fields and source SQLite table rows without altering text.
"""
import argparse,csv,gzip,hashlib,io,json,pathlib,re,sqlite3,tempfile,zipfile

PIN={
 "ar":{"csv":"81d58b15f67efe56a8e12dd274953019ad643e13b28500978c33bd6ecdcfed74","zip":"1d5a2b5e89c07903550883af37a29f720e291eb8ca1ab28121bb0e7437fb6c70","sqlite":"0eaec8283524c4d2bf9fb8cf1d0c0a77c753d472ac962cb51413a2c3cd8da70a","version":"1.8.0","count":3582},
 "en":{"csv":"a65e73317685f69cee26e56d2376516e375557b2e48a1d109a7eff5a6f07f48a","zip":"d428fb67eabbce2fd9ad2dbe8f45d55241ba26441aa06d3d716220ca30bb0a2b","sqlite":"20e794ba8a0549dee3e08f3ab96dcd80b467e681ab165839faee3b30dfd9cabb","version":"1.25.0","count":2328}}
HEADERS={
 "ar":["id","title","hadith_text","explanation","word_meanings","benefits","grade","takhrij","link"],
 "en":["id","title_ar","title","hadith_text_ar","hadith_text","explanation_ar","explanation","benefits_ar","benefits","grade_ar","takhrij_ar","grade","takhrij","lang","link"]}
def sha(b):return hashlib.sha256(b).hexdigest()
def require(condition,message):
 if not condition:raise ValueError(message)
def pinned(path,digest):
 raw=pathlib.Path(path).read_bytes();require(sha(raw)==digest,"Unreviewed source digest: "+str(path));return raw
def csv_parse(raw,lang):
 reader=csv.reader(io.StringIO(raw.decode("utf-8"),newline=""))
 notice=next(reader);header=next(reader)
 require(header==HEADERS[lang] and len(notice)==len(header) and all(not x for x in notice[1:]),"Unexpected header")
 require("v"+PIN[lang]["version"] in notice[0] and "PLEASE DON'T REMOVE" in notice[0],"Wrong copyright/version notice")
 rows=[]
 for cells in reader:
  require(len(cells)==len(header),"Truncated CSV row")
  x=dict(zip(header,cells));require(re.fullmatch(r"[1-9][0-9]{0,7}",x["id"]) is not None,"Invalid source ID")
  require(x["title"].strip() and x["hadith_text"].strip(),"Empty source title/text")
  require(x["link"]==f'https://hadeethenc.com/{lang}/browse/hadith/{x["id"]}',"Unexpected source URL")
  require(all(not re.search(r"<\/?[A-Za-z]+\b",value) for value in cells),"Unexpected active markup")
  rows.append(x)
 require(len(rows)==PIN[lang]["count"] and len({x["id"] for x in rows})==len(rows),"Unexpected source coverage")
 return {"notice":notice,"headers":header,"rows":rows}
def sqlite_parse(raw,lang,csvrows):
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  require(z.namelist()==[lang+".sqlite"],"Unexpected source archive members")
  info=z.infolist()[0];require(info.file_size<30_000_000,"Oversized source database")
  data=z.read(info);require(sha(data)==PIN[lang]["sqlite"],"Unreviewed source database")
 with tempfile.TemporaryDirectory() as tmp:
  f=pathlib.Path(tmp)/"source.sqlite";f.write_bytes(data)
  with sqlite3.connect(f.as_uri()+"?mode=ro&immutable=1",uri=True) as db:
   db.row_factory=sqlite3.Row
   require(db.execute("pragma integrity_check").fetchone()[0]=="ok","Invalid database integrity")
   tables=[r[0] for r in db.execute("select name from sqlite_master where type='table' order by name")]
   require(tables==["categories","category_hadeeth","hadeeths","sqlite_sequence"],"Unexpected tables")
   out={name:[dict(row) for row in db.execute('select * from "'+name+'"')] for name in tables}
 bodies={x["id"]:x for x in out["hadeeths"]};categories={x["id"]:x for x in out["categories"]}
 require(len(bodies)==len(out["hadeeths"])==len(csvrows),"Duplicate SQLite IDs")
 require(all(bodies[int(x["id"])]["title"]==x["title"] and bodies[int(x["id"])]["hadeeth"]==x["hadith_text"] for x in csvrows),"CSV/SQLite body/title disagreement")
 require(all(x["category_id"] in categories and x["hadeeth_id"] in bodies for x in out["category_hadeeth"]),"Broken category reference")
 for ident,row in categories.items():
  seen={ident};pid=row["parent_id"]
  while pid:
   require(pid in categories and pid not in seen,"Invalid category tree")
   seen.add(pid);pid=categories[pid]["parent_id"]
 require(len({(x["category_id"],x["hadeeth_id"]) for x in out["category_hadeeth"]})==len(out["category_hadeeth"]),"Duplicate category membership")
 return out
def generate(args):
 out={"schemaVersion":1,"source":"HadeethEnc.com","versionChecked":"2026-12-23","languages":{}}
 for lang in ("ar","en"):
  pin=PIN[lang];csvdata=csv_parse(pinned(getattr(args,lang+"_csv"),pin["csv"]),lang)
  dbdata=sqlite_parse(pinned(getattr(args,lang+"_zip"),pin["zip"]),lang,csvdata["rows"])
  out["languages"][lang]={"version":pin["version"],"sha256":{k:pin[k] for k in ("csv","zip","sqlite")},"csv":csvdata,"sqlite":dbdata}
 ar={r["id"]:r for r in out["languages"]["ar"]["csv"]["rows"]}
 en=out["languages"]["en"]["csv"]["rows"]
 mismatched=[r["id"] for r in en if r["id"] not in ar or ar[r["id"]]["hadith_text"]!=r["hadith_text_ar"]]
 require(set(mismatched)=={"5457","65065"},"Unexpected Arabic/translation alignment discrepancy")
 out["unpairedArabicVersions"]=sorted(mismatched,key=int)
 raw=json.dumps(out,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode()
 blob=gzip.compress(raw,compresslevel=9,mtime=0)
 pathlib.Path(args.output).write_bytes(blob)
 if args.reader_directory:
  dest=pathlib.Path(args.reader_directory);dest.mkdir(parents=True,exist_ok=True)
  require(not any(dest.iterdir()),"Reader directory must be empty")
  def write(name,value):
   data=gzip.compress(json.dumps(value,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode(),compresslevel=9,mtime=0)
   (dest/name).write_bytes(data)
   return {"file":name,"sha256":sha(data),"bytes":len(data)}
  cats={};records={};entries={}
  for lang,source in out["languages"].items():
   cats[lang]={k:v for k,v in source.items() if k not in ("csv","sqlite")}
   cats[lang]["csv"]={k:v for k,v in source["csv"].items() if k!="rows"}
   cats[lang]["sqlite"]={k:v for k,v in source["sqlite"].items() if k!="hadeeths"}
   sql={str(x["id"]):x for x in source["sqlite"]["hadeeths"]}
   for row in source["csv"]["rows"]:
    ident=row["id"]
    records.setdefault(ident,{})[lang]={"csv":row,"sqlite":sql[ident]}
    entries.setdefault(ident,{})[lang]=row["title"]
  chunks=[]
  for i in range(0,len(records),80):
   ids=sorted(records,key=int)[i:i+80];index=len(chunks)
   chunks.append(write(f"records-{index:03}.json.gz",{ident:records[ident] for ident in ids}))
   for ident in ids:entries[ident]["chunk"]=index
  manifest={"schemaVersion":out["schemaVersion"],"source":out["source"],"versionChecked":out["versionChecked"],"languages":cats,"unpairedArabicVersions":out["unpairedArabicVersions"],"entries":entries,"chunks":chunks}
  print("Reader index:",write("catalog.json.gz",manifest),"chunks",len(chunks))
 print("Arabic",len(ar),"English",len(en),"exact Arabic matches",len(en)-len(mismatched),"isolated mismatches",mismatched)
 print("Corpus SHA256",sha(blob),"uncompressed bytes",len(raw),"compressed bytes",len(blob))
def main():
 p=argparse.ArgumentParser(description=__doc__)
 for lang in ("ar","en"):
  for src in ("csv","zip"):p.add_argument("--"+lang+"-"+src,required=True)
 p.add_argument("--output",required=True);p.add_argument("--reader-directory");generate(p.parse_args())
if __name__=="__main__":main()
