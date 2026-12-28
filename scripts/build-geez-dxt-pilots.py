#!/usr/bin/env python3
"""Prepare exact named Ge'ez witnesses and preserve every alignment exception.
Uses only the EOTCed editions from Beta maṣāḥǝft; never the NC Enoch ed1."""
import argparse,gzip,hashlib,json,re,xml.etree.ElementTree as ET
from pathlib import Path
NS="{http://www.tei-c.org/ns/1.0}"
XML_ID="{http://www.w3.org/XML/1998/namespace}id"
REV="90b6095489bbe07cd52d0d688c34ee628fd47136"
INPUTS=[("1-enoch","1En","1 Enoch","LIT1340EnochE.xml","61dd5b372894e54c10f661740d0dd3fbfbfaeef4c99c55690eed4b4aae03f6d9"),("jubilees","Jub","Jubilees","LIT1697Jubilees.xml","d8c6eaa3857c35d8e467a6c150178fc02395fc569527bedfc7687c43cc68d87f")]
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument("--source-dir",type=Path,required=True);p.add_argument("--review",type=Path,required=True);p.add_argument("--output",type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
 d=json.load(gzip.open(a.review,"rt"))
 for slug,osis,title,filename,checksum in INPUTS:
  b=(a.source_dir/filename).read_bytes();assert hashlib.sha256(b).hexdigest()==checksum
  root=ET.fromstring(b);lic=[l for l in root.iter(NS+"licence") if l.get("target")=="http://creativecommons.org/licenses/by-sa/4.0/"];assert len(lic)==1
  ed=next(x for x in root.iter(NS+"div") if x.get(XML_ID)=="EOTCed")
  native={}; extras=[]
  for c in ed.findall(NS+"div"):
   number=re.search(r"(\d+)$",c.get("n") or c.get(XML_ID,""))
   if not number:
    extras.append({"id":c.get(XML_ID),"lines":[{"number":l.get("n"),"text":"".join(l.itertext()).strip()} for l in c.iter(NS+"l")]});continue
   ch=int(number[1])
   for l in c.iter(NS+"l"):
    assert l.get("n","").isdigit() and len(list(l))==0
    key=(ch,int(l.get("n")));assert key not in native
    text="".join(l.itertext()).strip();assert text;native[key]=text
  dxt={(u["chapter"],u["unitNumber"]):u for u in d["units"] if u["bookKey"]==slug}
  verses=[];mapping=[]
  for (c,n),original in sorted(native.items()):
   ref=f"{osis}.{c}.{n}";u=dxt.get((c,n))
   verses.append({"osisId":ref,"chapter":c,"number":n,"original":original,"translation":u["body"] if u else None,"omittedInBase":False})
   if u:mapping.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[ref],"state":"reference-match-review","notes":len(u["footnotes"])})
  for k in sorted(dxt.keys()-native.keys()):
   u=dxt[k];mapping.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[],"state":"unresolved-review","notes":len(u["footnotes"])})
  out={"state":"original-source-pilot","collection":"jewish-apocrypha","slug":slug,"osis":osis,"title":title,"language":"gez","direction":"ltr",
       "license":"cc-by-sa-4.0","source":f"https://github.com/BetaMasaheft/Works/blob/{REV}/1001-2000/{filename}",
       "attribution":"Beta maṣāḥǝft, University of Hamburg, Ethiopian Orthodox Tewahedo Church printed Ge'ez text (EOTCed edition), CC BY-SA 4.0 file license. Does not use the separately noncommercial Enoch edition ed1. Verify edition-specific attribution and rights before release.",
       "originalSha256":checksum,"unitCount":len(verses),"chapterCount":len({c for c,n in native}),"sourceHeadingMetadata":extras,
       "dxtCount":len(dxt),"referenceMatchCount":len(dxt.keys()&native.keys()),"dxtUnmatched":sorted(dxt.keys()-native.keys()),"sourceOnly":sorted(native.keys()-dxt.keys()),
       "verses":verses,"sourceMapping":mapping}
  (a.output/(slug+".json.gz")).write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
  print(slug,out["referenceMatchCount"],"/",out["dxtCount"],"candidate matches;",len(out["dxtUnmatched"]),"unmatched, ",len(out["sourceOnly"]),"native-only")
if __name__=="__main__":main()
