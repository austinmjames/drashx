"""Check historical Aqdas page-locator metadata; optional exact local scan bytes."""
import argparse
import copy
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
FILENAME = "bahai-aqdas-1899-source-locators-v0.1.json"
HASH = re.compile(r"^[0-9a-f]{64}$")


def verify(doc, scans=None):
    assert doc["status"] == "historical-source-locators-only"
    assert len(doc["pages"]) == doc["summary"]["imagePages"] == 29
    assert doc["summary"]["historicalUnitRange"] == [1, 472]
    assert doc["summary"]["modernEnglishPrintedPageRange"] == [19, 89]
    assert all(v is False for v in doc["reviewGates"].values())
    assert len(doc["reviewGates"]) == 7
    for key in ("catalogueSha256", "directorySha256"):
        assert HASH.fullmatch(doc["edition"][key])
    ends = [9,27,44,58,70,86,104,118,132,148,158,174,191,208,224,241,256,271,291,310,328,349,364,383,403,418,434,453,472]
    start=1
    engstart=19
    hashes=set()
    base=doc["edition"]["directory"]
    assert base == "https://www.h-net.org/~bahai/areprint/vol1/aqdas/aqdtum/"
    for i, (r,end) in enumerate(zip(doc["pages"],ends),1):
        assert set(r) == {"printedPage","scan","bytes","sha256","dimensions","historicalUnitStart","historicalUnitEnd","rangeEvidence","modernEnglishPrintedPageRange","modernLocatorStatus","review"}
        assert r["printedPage"] == i
        assert r["scan"] == base+f"aqd{i:03}.gif"
        assert type(r["bytes"]) is int and r["bytes"]>0
        assert HASH.fullmatch(r["sha256"]) and r["sha256"] not in hashes
        hashes.add(r["sha256"])
        assert len(r["dimensions"]) == 2 and all(type(x) is int and x>0 for x in r["dimensions"])
        assert r["historicalUnitStart"] == start and r["historicalUnitEnd"] == end
        assert r["rangeEvidence"] == ("visible-margin-labels" if i==1 else "visible-running-header")
        assert r["modernLocatorStatus"] == "catalogue-only-unverified"
        span=r["modernEnglishPrintedPageRange"]
        assert len(span)==2 and span[0]==engstart and span[1]>span[0]
        engstart=span[1]
        start=end+1
        if scans:
            path=scans/urlparse(r["scan"]).path.rsplit("/",1)[-1]
            content=path.read_bytes()
            assert len(content)==r["bytes"]
            assert hashlib.sha256(content).hexdigest()==r["sha256"]
            assert content[:6] in (b"GIF87a",b"GIF89a")
            assert [int.from_bytes(content[6:8],"little"),int.from_bytes(content[8:10],"little")] == r["dimensions"]
    assert len(hashes)==29 and start==473 and engstart==89


if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--scans",type=Path,help="Optional local copies of the 29 exact historical GIFs")
    args=p.parse_args()
    d=json.loads((ROOT/FILENAME).read_text())
    verify(d,args.scans)
    bad=[
        lambda x:x["reviewGates"].update(readyForIngest=True),
        lambda x:x["pages"].pop(),
        lambda x:x["pages"][4].update(historicalUnitStart=58),
        lambda x:x["pages"][28].update(historicalUnitEnd=471),
        lambda x:x["pages"][3].update(sha256=x["pages"][2]["sha256"]),
        lambda x:x["pages"][0].update(scan=x["pages"][1]["scan"]),
        lambda x:x["pages"][0].update(modernLocatorStatus="verified"),
        lambda x:x["pages"][18].update(modernEnglishPrintedPageRange=[17,119]),
        lambda x:x["pages"][2].update(rawText="not allowed"),
        lambda x:x["pages"][1].update(dimensions=[0,0]),
    ]
    for i, mutate in enumerate(bad,1):
        item=copy.deepcopy(d);mutate(item)
        try:
            verify(item)
        except (AssertionError,KeyError,TypeError):
            continue
        raise AssertionError(f"mutation {i} passed")
    print(f"Aqdas: 29 page locators, historical ranges 1–472, {len(bad)} negative cases rejected"+("; exact GIF bytes verified" if args.scans else ""))
