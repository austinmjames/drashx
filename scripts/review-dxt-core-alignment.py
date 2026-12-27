#!/usr/bin/env python3
"""Record structural source alignment decisions for the existing four corpora.

Reference alignment is not a scholarly approval of every translation or a
rights/publication approval. All source documents remain immutable; review
outputs are private and explicitly ineligible for publication.
"""
import argparse, collections, gzip, hashlib, json
from pathlib import Path

def read(path):return json.load(gzip.open(path,"rt"))
def sha(raw):return hashlib.sha256(raw).hexdigest()

VARIANT_NOTE={
 "neh-7-variant":"The supplied translation retains the traditional horses and mules line; the current native Hebrew verse corpus has no independent anchor at this address.",
 "luke-17-variant":"The supplied translation retains a traditional textual variant; the current Greek base has no independent anchor at this address.",
 "acts-8-variant":"The supplied translation retains the traditional confession in this variant; the current Greek base has no independent anchor at this address.",
 "acts-15-variant":"The supplied translation retains a traditional textual variant; the current Greek base has no independent anchor at this address.",
 "acts-24-variant":"The supplied translation retains a traditional passage whose verse address is absent from the current Greek base.",
 "rom-16-doxology":"The supplied edition locates this doxology at Romans 16:25–27. The current corpus reserves the corresponding alternative address without an independent Greek witness; no Greek text is invented."
}
REVIEW_GROUPS={
 "num-26-boundary":("span-review",("Num.25.19","Num.26.1")),
 "1sa-20-boundary":("span-review",("1Sam.20.42","1Sam.21.1")),
 "1ki-18-split":("split-review",None),
 "1ki-22-boundary":("span-review",("1Kgs.22.43","1Kgs.22.44")),
 "isa-63-split":("split-review",("Isa.63.19",)),
 "ps-13-split":("split-review",("Ps.13.6",)),
 "1ch-12-span":("span-review",("1Chr.12.4","1Chr.12.5")),
 "acts-19-split":("split-review",("Acts.19.40",)),
 "2co-13-split":(None,None),
 "rev-13-boundary":("span-review",("Rev.12.18","Rev.13.1"))
}
def main():
 p=argparse.ArgumentParser(description=__doc__)
 for key in ("root","draft","core","output"):p.add_argument("--"+key,type=Path,required=True)
 a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
 manifest=json.load(open(a.draft/"manifest.json"));results=[]
 for meta in manifest["plans"]:
  work=meta["work"];path=a.draft/f"{work}.draft.json.gz";raw=path.read_bytes()
  assert sha(raw)==meta["sha256"]
  plan=read(path);assert not plan["rightsReviewed"] and not plan["published"]
  native={}
  for file in (a.root/"data"/"texts"/work).glob("*.json"):
   b=json.load(open(file))
   for v in b["verses"]:
    assert v["osisId"] not in native;native[v["osisId"]]=v
  rows=[];stats=collections.Counter();groups=collections.Counter()
  for u in plan["units"]:
   proposal=u["proposal"];status=proposal["status"];ids=proposal["nativeOsisIds"];group=proposal.get("reviewGroup")
   assert len(ids)==len(set(ids)) and all(i in native for i in ids)
   real=[name for name in ids if not native[name].get("omittedInBase",False) and native[name].get("original","").strip()]
   note=None
   if status=="reference-match":
    assert len(ids)==len(real)==1,(work,u["sourceRef"],ids)
    state="mapped"
   elif status=="variant-anchor-review":
    assert ids and not real and work=="nt"
    state="variant";note="The supplied edition retains this traditional verse. The current Greek corpus marks the corresponding address as lacking an independent original witness."
   elif group in VARIANT_NOTE:
    assert not real,(work,u["sourceRef"],ids)
    state="variant";note=VARIANT_NOTE[group]
   elif group in REVIEW_GROUPS:
    expected_status,targets=REVIEW_GROUPS[group]
    if expected_status:assert status==expected_status
    if targets:assert tuple(ids)==targets
    if group=="2co-13-split":
     assert tuple(ids)==(("2Cor.13.13",) if u["sourceRef"].endswith(":14") else ("2Cor.13.12",))
    if group=="1ki-18-split":
     assert tuple(ids)==(("1Kgs.18.33","1Kgs.18.34") if u["sourceRef"].endswith(":33") else ("1Kgs.18.34",))
    assert real==ids and ids
    state="mapped"
   else:
    raise ValueError(f"Unreviewed nonstandard source proposal: {work} {u['sourceRef']} {status}")
   if group:groups[group]+=1
   stats[state]+=1
   rows.append({"sourceUnitKey":u["sourceUnitKey"],"sourceRef":u["sourceRef"],"bodySha256":sha(u["body"].encode()),
                "nativeOsisIds":ids,"alignmentState":state,"variantNote":note,
                "originalProposal":status,"reviewGroup":group,
                "rightsReview":proposal["rightsReview"]})
  assert len(rows)==plan["expectedUnits"]
  rights_holds=sum(r["rightsReview"]=="hold-modern-edition-review" for r in rows)
  heading_review=read(a.core).get("heading_review",[]) if work=="tanakh" else []
  result={"state":"structural-alignment-review","work":work,"editionSlug":"dxt-2026",
          "sourceSha256":plan["sourceSha256"],"draftSha256":meta["sha256"],
          "rightsReviewed":False,"published":False,"sourceRightsHolds":rights_holds,
          "mapped":stats["mapped"],"variants":stats["variant"],"headingReview":heading_review,"units":rows}
  out=a.output/f"{work}.alignment.json.gz"
  out.write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
  results.append({"work":work,**dict(stats),"rightsHolds":rights_holds,"headings":len(heading_review),"sha256":sha(out.read_bytes()),"reviewGroups":dict(groups)})
 print(json.dumps(results,indent=2))
if __name__=="__main__":main()
