"""Metadata-only guard for the 1903 Cairo excerpt witness. Never validate for ingestion."""
import argparse
import copy
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent
SOURCE="bahai-aqdas-cairo-excerpt-witness-v0.1.json"


def verify(d,pdf=None):
    assert d["status"]=="historical-excerpt-comparison-only"
    assert not any(d["reviewGates"].values()) and d["reviewGates"]["completeWitness"] is False
    w=d["witness"]
    assert w["id"]=="aqdas-ar-mahdi-cairo-1903-excerpts"
    assert w["sha256"]=="63bdd9773adcc9eda58035e55b7f12d000cbd8a1d8d303d8472efa68abdcf2e6"
    assert w["pdfPages"]==460 and w["titlePdfPage"]==15
    assert w["subsetPrintedPages"]==[387,432] and w["subsetPdfPages"]==[401,446]
    assert len(d["pageLocators"])==46
    for p,r in enumerate(d["pageLocators"],387):
        assert set(r)=={"printedPage","pdfPage","printedNumberVisuallyVerified","contentStatus"}
        assert r["printedPage"]==p and r["pdfPage"]==p+14
        assert r["printedNumberVisuallyVerified"] is True and r["contentStatus"]=="mixed-excerpts-and-editorial-material"
    a=d["directComparisonAnchors"]
    assert [(x["tumanskiiPrintedPage"],x["cairoPrintedPage"],x["cairoPdfPage"]) for x in a]==[(1,387,401),(29,432,446)]
    assert [x["tumanskiiHistoricalUnitRange"] for x in a]==[[1,1],[472,472]]
    assert all(x["evidence"] for x in a)
    assert all("rawText" not in x for x in a)
    if pdf:
        b=pdf.read_bytes();assert len(b)==w["bytes"] and hashlib.sha256(b).hexdigest()==w["sha256"]


if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--pdf",type=Path);args=p.parse_args()
    d=json.loads((ROOT/SOURCE).read_text());verify(d,args.pdf)
    mutations=[
        lambda x:x["reviewGates"].update(readyForIngest=True),
        lambda x:x["reviewGates"].update(completeWitness=True),
        lambda x:x["witness"].update(sha256="0"*64),
        lambda x:x["witness"].update(subsetPrintedPages=[387,431]),
        lambda x:x["pageLocators"].pop(),
        lambda x:x["pageLocators"][5].update(pdfPage=99),
        lambda x:x["pageLocators"][5].update(contentStatus="canonical-text"),
        lambda x:x["pageLocators"][5].update(rawText="not allowed"),
        lambda x:x["directComparisonAnchors"][1].update(tumanskiiHistoricalUnitRange=[471,472]),
        lambda x:x["directComparisonAnchors"][0].update(cairoPdfPage=402),
    ]
    for n,change in enumerate(mutations,1):
        trial=copy.deepcopy(d);change(trial)
        try:verify(trial)
        except (AssertionError,KeyError,TypeError):continue
        raise AssertionError(f"negative mutation {n} passed")
    print("Aqdas Cairo excerpt: 46 page locators, 2 comparison anchors, 10 negatives rejected, every ingest gate false")
