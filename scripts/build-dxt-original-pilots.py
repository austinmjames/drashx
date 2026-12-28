#!/usr/bin/env python3
"""Private source alignment pilots for verified Hebrew, Greek and Coptic texts.
The output is not a publication or complete original-source registry."""
import argparse
import gzip
import hashlib
import html
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

def trusted(path,sha):
    b=Path(path).read_bytes()
    if hashlib.sha256(b).hexdigest()!=sha:raise ValueError(f"Source checksum mismatch: {path}")
    return b
def clean_avot(s):
    # Exact edition's only markup is two line breaks and a bold span.
    if any(t not in ("<br>","<b>","</b>") for t in re.findall(r"<[^>]+>",s)):
        raise ValueError("Unexpected Hebrew source markup")
    return html.unescape(s.replace("<br>","\n").replace("<b>","").replace("</b>","")).strip()
def avot(path):
    raw=trusted(path,"f1480e5a9c78153c616a85a9fb45ea7485f39036f05e39fd6e409c2b4eb51da1")
    data=json.loads(raw)
    assert data["license"]=="Public Domain" and data["versionTitle"]=="Mishnah, ed. Romm, Vilna 1913"
    return {(c,n):clean_avot(v) for c,ch in enumerate(data["text"],1) for n,v in enumerate(ch,1)}, {}
def didache(path):
    raw=trusted(path,"f44febe3572b110197e24b9598facbacf4e3422fd529da263a3c145c6d0a51fe")
    out={}; extras={}
    for line in raw.decode("utf-8").splitlines():
        if not line.strip():continue
        m=re.fullmatch(r"(\d+)\.(\d+) (.+)",line)
        if not m:raise ValueError("Unexpected Greek source line")
        c,n=map(int,m.groups()[:2]);text=m[3].strip()
        if c==0:extras[f"{c}.{n}"]=text;continue
        if (c,n) in out:raise ValueError("Repeated Greek reference")
        out[c,n]=text
    return out,extras
def thomas(path):
    raw=trusted(path,"1bf29e47f244d815ef97158d8caa3dc422df2861c07a73cc58ff1e0ab32e2149")
    r=ET.fromstring(raw);ns="{http://www.tei-c.org/ns/1.0}"
    assert any(x.get("target")=="https://creativecommons.org/licenses/by/4.0/" for x in r.iter(ns+"licence"))
    out={};extras={}
    for div in r.iter(ns+"div1"):
        number=div.get("n")
        phrases=list(div.iter(ns+"phr"))
        if sum(len(list(p.iter(ns+"w"))) for p in phrases)!=len(list(div.iter(ns+"w"))):raise ValueError("Coptic token outside bound group")
        # Preserve bound groups; the TEI uses whitespace solely for XML layout.
        words=["".join("".join(p.itertext()).split()) for p in phrases]
        if not all(words):raise ValueError("Empty Coptic bound group")
        text=" ".join(words)
        if number=="0" or number=="subtitle":extras[number]=text;continue
        if not number or not number.isdigit():raise ValueError("Unrecognized Coptic section")
        key=(1,int(number))
        if key in out:raise ValueError("Duplicate Coptic saying")
        out[key]=text
    return out,extras
SPECS=[
 {"collection":"pirkei-avot","slug":"pirkei-avot","osis":"Avot","title":"Pirkei Avot","language":"hbo","direction":"rtl","license":"public-domain","source":"https://www.nli.org.il/he/books/NNL_ALEPH001741739","attribution":"Mishnah, ed. Romm, Vilna 1913, digitized by Sefaria, public domain. Hebrew original edition.","parse":avot},
 {"collection":"didache","slug":"didache","osis":"Didache","title":"Didache","language":"grc","direction":"ltr","license":"cc-by-sa-4.0","source":"https://doi.org/10.5281/zenodo.2555673","attribution":"James Tauber and Seumas Macdonald, Open Apostolic Fathers v1.0 (2019), corrected Lake Greek edition, CC BY-SA 4.0. Source revision a07f9207902d2a7a88aa3e7c8fb3671d7ef6f0ff.","parse":didache},
 {"collection":"christian-apocrypha","slug":"gospel-of-thomas","osis":"GosThom","title":"Gospel of Thomas","language":"cop","direction":"ltr","license":"cc-by-4.0","source":"https://data.copticscriptorium.org/urn:cts:copticLit:nh.thomas.NHAM02:0-114","attribution":"Coptic SCRIPTORIUM, Gospel of Thomas, Paul Dilley et al., NHC II.2 Coptic witness, CC BY 4.0. Source revision 6fb51458e7156dd5387c2b2dca207aac1692e4d0. Bound groups extracted from TEI; XML layout whitespace removed.","parse":thomas},
]
def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--review",type=Path,required=True); ap.add_argument("--output",type=Path,required=True)
    ap.add_argument("--avot",type=Path,required=True);ap.add_argument("--didache",type=Path,required=True);ap.add_argument("--thomas",type=Path,required=True)
    a=ap.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    for spec,file in zip(SPECS,[a.avot,a.didache,a.thomas]):
        native,extras=spec["parse"](file)
        d=json.load(gzip.open(a.review/f"{spec['collection']}.review.json.gz","rt"))
        records={}
        for unit in d["units"]:
            if unit["bookKey"]!=spec["slug"]:continue
            if spec["slug"]=="gospel-of-thomas":
                key=(1,unit["sourceMetadata"]["saying"])
            else:key=(unit["chapter"],unit["unitNumber"])
            if key in records:raise ValueError("Duplicate DXT unit")
            records[key]=unit
        if set(native)!=set(records):raise ValueError(f"Source reference mismatch {spec['slug']}")
        verses=[];mapping=[]
        for (ch,n),original in sorted(native.items()):
            if not original.strip():raise ValueError("Missing original witness")
            u=records[ch,n];osis=f"{spec['osis']}.{ch}.{n}"
            verses.append({"osisId":osis,"chapter":ch,"number":n,"original":original,"translation":u["body"],"omittedInBase":False})
            mapping.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[osis],"state":"reference-match-review","notes":len(u["footnotes"])})
        out={k:v for k,v in spec.items() if k!="parse"}
        out.update({"state":"original-source-pilot","originalSha256":hashlib.sha256(file.read_bytes()).hexdigest(),
                    "chapterCount":len({c for c,n in native}),"unitCount":len(verses),"footnoteCount":sum(x["notes"] for x in mapping),
                    "sourceHeadingMetadata":extras,"verses":verses,"sourceMapping":mapping})
        dest=a.output/f"{spec['slug']}.json.gz"
        dest.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
        print(spec["slug"],out["unitCount"],out["footnoteCount"],"exact source-reference match, original witness preserved")
if __name__=="__main__":main()
