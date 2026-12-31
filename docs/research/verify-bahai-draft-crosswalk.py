#!/usr/bin/env python3
"""Check candidate-review provenance, boundaries and hold flags, never semantic truth."""
from pathlib import Path
from collections import Counter
from copy import deepcopy
import argparse
import gzip
import hashlib
import json

ROOT = Path(__file__).resolve().parent
N = ROOT / "bahai-hidden-words-1921-native-first-pass-v0.1.json.gz"
E = ROOT / "bahai-hidden-words-1929-first-pass-v0.1.json.gz"
L = ROOT / "bahai-hidden-words-source-locators-v0.1.json"
P = ROOT / "bahai-hidden-words-draft-crosswalk-v0.1.json.gz"
native = json.load(gzip.open(N))
english = json.load(gzip.open(E))
packet = json.load(gzip.open(P))
FLAGS = ("independentReviewVerified", "semanticAlignmentVerified", "readyForIngest")
RECHECKS = {
    "Arabic-18": "proposed-transcription-correction",
    "Arabic-25": "translation-nuance-retained",
    "Arabic-42": "translation-nuance-retained",
    "Arabic-60": "translation-nuance-retained",
    "Persian-1": "cross-boundary-correspondence",
    "Persian-2": "translation-nuance-retained",
    "Persian-11": "clause-structure-supported",
    "Persian-19": "historical-orthography-hold",
    "Persian-29": "proposed-transcription-correction",
    "Persian-49": "translation-nuance-retained",
    "Persian-51": "translation-nuance-retained",
    "Persian-52": "cross-boundary-correspondence",
    "Persian-53": "cross-boundary-correspondence",
    "Persian-57": "heading-body-correspondence",
    "Persian-68": "unresolved-source-reading",
}
PROPOSALS = {
    "Arabic-18": ("ما لا تحبه", "ما لا نحبه"),
    "Persian-29": ("از عهدم غفلت نمودی", "از تمامی نعیمم غفلت نمودی"),
}

def digest(data):
    return hashlib.sha256(data).hexdigest()

def strhash(text):
    return digest(text.encode("utf-8"))

def rowhash(row):
    return strhash(json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(",", ":")))

def refs(records, line_key):
    return [{"printPage": s["printPage"], line_key: s[line_key]} for s in records]

def validate(d):
    assert d["status"] == "draft-candidate-crosswalk-research-only"
    assert d["previousDraftCommit"] == "b01a169ae9b9399b87be5342d9a54a8f07ed4801"
    assert all(d[f] is False for f in FLAGS)
    assert d["inputs"] == {p.name: digest(p.read_bytes()) for p in (N,E,L)}
    assert d["sourceFacsimiles"] == {
        "cairo1921.pdf": native["source"]["sha256"],
        "london1929.pdf": english["source"]["sha256"],
    }
    assert d["counts"] == {
        "numberedCandidatePairs": 153, "Arabic": 71, "Persian": 82,
        "targetedRechecks": 15, "proposedNativeCorrections": 2,
        "nativeParatext": 7, "englishParatext": 6,
        "independentVerifiedPairs": 0, "semanticAlignmentVerifiedPairs": 0,
    }
    assert len(d["numberedPairs"]) == len(native["units"]) == len(english["units"]) == 153
    rechecks = {}
    for row, a, b in zip(d["numberedPairs"], native["units"], english["units"]):
        assert row["id"] == b["id"]
        assert (row["part"], row["number1929"]) == (a["part"], a["number1929"]) == (b["part"], b["number1929"])
        assert row["candidateStatus"] == "broad-draft-body-correspondence-only"
        assert row["reviewRequired"] is True and all(row[f] is False for f in FLAGS)
        assert isinstance(row["draftCorrespondenceNote"], str) and row["draftCorrespondenceNote"].strip()
        assert row["native"] == {
            "start": a["sourceStart"], "end": a["sourceEnd"], "rowSha256": rowhash(a),
            "physicalSequence": a["physicalSequence"], "printedNumber": a["printedNumber"],
            "bodySha256": strhash(a["bodyDraft"]), "headingSha256": strhash(a["headingDraft"]),
            "draftLineRefs": refs(a["segments"], "draftLine"),
        }
        assert row["english"] == {
            "start": b["sourceStart"], "end": b["sourceEnd"], "rowSha256": rowhash(b),
            "bodySha256": strhash(b["bodyDiplomatic"]), "headingSha256": strhash(b["heading"]),
            "headingLineRefs": refs(b["headingLines"], "line"), "bodyLineRefs": refs(b["bodyLines"], "line"),
        }
        if row["id"] in RECHECKS:
            ck = row["targetedRecheck"]
            assert ck["status"] == RECHECKS[row["id"]]
            assert ck["independentReviewVerified"] is False
            assert isinstance(ck["observation"], str) and ck["observation"].strip()
            assert ck["nativeViewedPrintPages"] == list(range(a["sourceStart"]["printPage"], a["sourceEnd"]["printPage"] + 1))
            assert ck["englishViewedPrintPages"] == list(range(b["sourceStart"]["printPage"], b["sourceEnd"]["printPage"] + 1))
            if row["id"] in PROPOSALS:
                old, new = PROPOSALS[row["id"]]
                assert ck["proposedNativeCorrection"] == {
                    "existingDraft": old, "candidateReading": new,
                    "applied": False, "requiresIndependentReview": True,
                }
                assert a["bodyDraft"].count(old) == 1
            else:
                assert "proposedNativeCorrection" not in ck
            rechecks[row["id"]] = ck["status"]
        else:
            assert "targetedRecheck" not in row
    assert rechecks == RECHECKS
    native_para = {x["id"]: x for x in native["paratext"]}
    english_para = {x["id"]: x for x in english["paratext"]}
    english_units = {x["id"]: x for x in english["units"]}
    assert len(d["paratextMappings"]) == len(native_para) == 7
    assert {r["nativeId"] for r in d["paratextMappings"]} == set(native_para)
    consumed = Counter()
    for row in d["paratextMappings"]:
        key = row["nativeId"]
        a = native_para[key]
        assert row["nativeRowSha256"] == rowhash(a)
        assert row["nativeDraftTextSha256"] == strhash(a["draftText"])
        assert row["nativeDraftLineRefs"] == refs(a["segments"], "draftLine")
        assert row["reviewRequired"] is True and all(row[f] is False for f in FLAGS)
        expected = []
        if key in english_para:
            b = english_para[key]
            expected.append({"type":"english-paratext", "id":key, "rowSha256":rowhash(b),
                             "draftTextSha256":strhash(b["draftText"])})
        if key == "persian-opening":
            b = english_units["Persian-1"]
            assert refs(b["headingLines"] + b["bodyLines"][:1], "line") == [
                {"printPage":23, "line":i} for i in (4,5,6,7)]
            expected[0]["nativeDraftLineRefs"] = [{"printPage":17,"draftLine":1}]
            expected.append({"type":"english-numbered-slice","id":b["id"],"rowSha256":rowhash(b),
                             "nativeDraftLineRefs":[{"printPage":17,"draftLine":2}],
                             "lineRefs":[{"printPage":23,"line":i} for i in (4,5,6,7)],
                             "role":"heading-plus-first-call-body-line"})
        elif key == "persian-prelude-53":
            b = english_units["Persian-52"]
            first = b["bodyLines"][-4]
            assert first["line"] == 5 and first["printPage"] == 43 and first["text"].endswith("Open")
            assert refs(b["bodyLines"][-4:], "line") == [{"printPage":43,"line":i} for i in range(5,9)]
            expected.append({"type":"english-numbered-slice","id":b["id"],"rowSha256":rowhash(b),
                             "nativeDraftLineRefs":[{"printPage":36,"draftLine":2}],
                             "lineRefs":[{"printPage":43,"line":i} for i in range(5,9)],
                             "firstLineStartChar":first["text"].index("Open"),
                             "role":"terminal-body-sentence"})
        assert row["targets"] == expected
        consumed.update(t["id"] for t in row["targets"] if t["type"] == "english-paratext")
    assert consumed == Counter({k:1 for k in english_para})
    print("PASS: 153 candidate pair anchors, 15 targeted rechecks, two unapplied proposals, seven native/six English paratext maps; zero certified or ingest-ready.")

def negative_tests():
    mutations = [
        lambda r: r.update(readyForIngest=True),
        lambda r: r.update(independentReviewVerified=True),
        lambda r: r.update(semanticAlignmentVerified=True),
        lambda r: r["inputs"].update({N.name:"0"*64}),
        lambda r: r["sourceFacsimiles"].update({"london1929.pdf":"0"*64}),
        lambda r: r["counts"].update(independentVerifiedPairs=1),
        lambda r: r["numberedPairs"].pop(),
        lambda r: r["numberedPairs"][44]["native"].update(printedNumber=45),
        lambda r: r["numberedPairs"][105]["native"].update(physicalSequence=35),
        lambda r: r["numberedPairs"][0]["native"].update(rowSha256="0"*64),
        lambda r: r["numberedPairs"][0]["english"].update(bodySha256="0"*64),
        lambda r: r["numberedPairs"][0].update(semanticAlignmentVerified=True),
        lambda r: r["numberedPairs"][0].update(readyForIngest=True),
        lambda r: r["numberedPairs"][17]["targetedRecheck"].update(independentReviewVerified=True),
        lambda r: r["numberedPairs"][17]["targetedRecheck"]["proposedNativeCorrection"].update(applied=True),
        lambda r: r["numberedPairs"][17]["targetedRecheck"]["proposedNativeCorrection"].update(candidateReading="invented"),
        lambda r: r["numberedPairs"][17]["targetedRecheck"]["nativeViewedPrintPages"].pop(),
        lambda r: r["numberedPairs"][24].pop("targetedRecheck"),
        lambda r: r["paratextMappings"].pop(),
        lambda r: r["paratextMappings"][1]["targets"].pop(),
        lambda r: r["paratextMappings"][5]["targets"][0].update(id="Persian-53"),
        lambda r: r["paratextMappings"][5]["targets"][0].update(firstLineStartChar=0),
        lambda r: r["paratextMappings"][6].update(readyForIngest=True),
        lambda r: r["numberedPairs"][0].update(independentReviewVerified=True),
    ]
    for i, mutate in enumerate(mutations, 1):
        d = deepcopy(packet)
        mutate(d)
        try:
            validate(d)
        except (AssertionError, KeyError, IndexError):
            continue
        raise AssertionError(f"Mutation {i} should have failed")
    print(f"PASS: {len(mutations)} negative provenance and release-gate tests.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--negative-tests", action="store_true")
    args = parser.parse_args()
    validate(packet)
    if args.negative_tests:
        negative_tests()
