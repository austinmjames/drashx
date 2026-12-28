#!/usr/bin/env python3
"""Index historical D&C scan section locations, not proofread verse text."""
import argparse, collections, gzip, hashlib, json, re
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pdf",type=Path,required=True)
    p.add_argument("--layout",type=Path,required=True)
    p.add_argument("--review",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    h=hashlib.sha256(a.pdf.read_bytes()).hexdigest()
    if h!="cba4ea1c050e60551ebf1e5ce34004dc5561b4bbc7b967a4cc2bd93a91effb07":
        raise ValueError("Unexpected historical PDF witness")
    pages=a.layout.read_text().split("\f")
    units=json.load(gzip.open(a.review,"rt"))["units"]
    count=collections.Counter(u["chapter"] for u in units if u["bookKey"]=="doctrine-and-covenants")
    matches=[]
    for pg in range(17,273):
        for line_no,line in enumerate(pages[pg-1].splitlines(),1):
            for m in re.finditer(r"\bSECTION[ \t]+(\d{1,3})\.?|\bOFFICIAL[ \t]+DECLARATION\b",line):
                matches.append({"section":int(m[1]) if m[1] else "OD-1","pdfPage":pg,"layoutLine":line_no,"column":m.start()+1})
    if [m["section"] for m in matches]!=list(range(1,137))+["OD-1"]:
        raise ValueError("Section headings do not align one-for-one")
    for i,m in enumerate(matches):
        m["dxtUnitCount"]=count[m["section"]] if isinstance(m["section"],int) else sum(u["bookKey"]=="official-declaration-1" for u in units)
        m["endLocationExclusive"]=matches[i+1].copy() if i+1<len(matches) else {"pdfPage":274,"layoutLine":1,"column":1}
        m["state"]="historical-scan-location-not-proofread"
    result={"source":"https://archive.org/details/doctrinecovenant0000jose_n3n7","edition":"1923 printing of 1921 edition","pdfSha256":h,"layoutSha256":hashlib.sha256(a.layout.read_bytes()).hexdigest(),"state":"scan-location candidates only","locations":matches,"remaining":{"137":count[137],"138":count[138],"OD-2":sum(u["bookKey"]=="official-declaration-2" for u in units)}}
    a.output.write_text(json.dumps(result,indent=2)+"\n")
    print(f"{len(matches)} section/declaration headings located; {sum(m['dxtUnitCount'] for m in matches)} DXT units associated with scan ranges (not proofread)")
if __name__=="__main__":
    main()
