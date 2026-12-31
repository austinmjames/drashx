#!/usr/bin/env python3
"""Verify draft structure and locator coverage, not transcription accuracy or rights."""
from collections import Counter
from copy import deepcopy
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parent
PRIVATE_FLAGS = ("readyForIngest", "secondReviewVerified")
REVIEW_FLAGS = PRIVATE_FLAGS + ("nativeTranscriptionVerified", "semanticAlignmentVerified")
manifest_path = ROOT / "bahai-hidden-words-source-locators-v0.1.json"
manifest = json.loads(manifest_path.read_text())
packet = json.loads(gzip.decompress((ROOT / "bahai-hidden-words-1921-native-first-pass-v0.1.json.gz").read_bytes()))
UNIT_PATTERN = re.compile(r"^(\d+)(?: \[([^\]]+)\])? \(([^)]+)\) (.+)$")
EXPECTED_PARATEXT = {
    "arabic-opening": (3, 1),
    "persian-opening": (17, 1),
    "persian-prelude-20": (23, 20),
    "persian-prelude-37": (30, 37),
    "persian-prelude-48": (34, 48),
    "persian-prelude-53": (36, 53),
    "persian-closing": (47, None),
}

def validate(draft):
    assert draft["sourceLocatorManifestSha256"] == hashlib.sha256(manifest_path.read_bytes()).hexdigest()
    assert draft["source"] == manifest["sourceEditions"][1]
    assert draft["status"] == "native-first-pass-research-only"
    assert all(draft[k] is False for k in REVIEW_FLAGS)
    assert draft["counts"] == {
        "ArabicFirstPassNumbered": 71, "PersianFirstPassNumbered": 82,
        "NativeSourcePages": 46, "UnnumberedSegments": 7,
        "NativeSecondPassVerified": 0, "SemanticAlignmentVerified": 0,
    }
    assert len(draft["reviewNotes"]) == 8
    assert all(r["notes"] for r in draft["reviewNotes"])
    pages = {p["printPage"]: p for p in draft["pages"]}
    assert len(pages) == len(draft["pages"]) == 46
    assert sorted(pages) == list(range(3, 49))
    source_lines = {}
    for n, page in pages.items():
        assert page["pdfPage"] == n // 2 + 34
        assert page["side"] == ("right" if n % 2 == 0 else "left")
        assert page["reviewRequired"] is True
        assert isinstance(page["draftLines"], list) and page["draftLines"]
        assert hashlib.sha256("\n".join(page["draftLines"]).encode()).hexdigest() == page["draftSha256"]
        for i, line in enumerate(page["draftLines"], 1):
            assert line.strip()
            source_lines[(n, i)] = line
    consumed = Counter()

    def check_segments(row):
        keys = [(s["printPage"], s["draftLine"]) for s in row["segments"]]
        assert keys and keys == sorted(keys)
        for a, b in zip(keys, keys[1:]):
            assert b == (a[0], a[1] + 1) or (
                b == (a[0] + 1, 1) and a[1] == len(pages[a[0]]["draftLines"])
            )
        for s, key in zip(row["segments"], keys):
            assert source_lines[key] == s["text"]
            consumed[key] += 1
        assert all((p < 17) == (row["part"] == "Arabic") for p, _ in keys)
        assert row["reviewRequired"] is True
        assert all(row[k] is False for k in PRIVATE_FLAGS)

    assert len(draft["units"]) == len(manifest["units"]) == 153
    for row, source in zip(draft["units"], manifest["units"]):
        assert (row["part"], row["number1929"], row["originalLanguage"]) == (
            source["part"], source["number1929"], source["originalLanguage"])
        loc = source["cairo1921"]
        assert row["sourceStart"] == loc
        assert row["english1929StartLocator"] == source["english1929"]
        assert row["physicalSequence"] == loc["logicalSequence"]
        assert row["printedNumber"] == loc["printedNumber"]
        assert all(row[k] is False for k in REVIEW_FLAGS)
        check_segments(row)
        first, *rest = row["segments"]
        assert first["printPage"] == loc["printPage"]
        end = pages[row["segments"][-1]["printPage"]]
        assert row["sourceEnd"] == {k: end[k] for k in ("printPage", "pdfPage", "side")}
        match = UNIT_PATTERN.fullmatch(first["text"])
        assert match and int(match[1]) == loc["logicalSequence"]
        assert match[3] == row["headingDraft"] and match[4].strip()
        assert row["bodyDraft"] == "\n".join([match[4]] + [s["text"] for s in rest])
        assert not any(UNIT_PATTERN.match(s["text"]) or s["text"].startswith("[") for s in rest)
    assert len(draft["paratext"]) == len(EXPECTED_PARATEXT)
    assert {r["id"] for r in draft["paratext"]} == set(EXPECTED_PARATEXT)
    for row in draft["paratext"]:
        check_segments(row)
        assert (row["segments"][0]["printPage"], row["beforeNumber1929"]) == EXPECTED_PARATEXT[row["id"]]
        assert row["draftText"] == "\n".join(s["text"] for s in row["segments"])
        assert not any(UNIT_PATTERN.match(s["text"]) for s in row["segments"])
    assert set(consumed) == set(source_lines) and set(consumed.values()) == {1}
    closing = next(r for r in draft["paratext"] if r["id"] == "persian-closing")
    assert [s["printPage"] for s in closing["segments"]] == [47, 48]
    print(f"PASS: 46 exact source pages, 153 numbered first-pass units, 7 unnumbered segments; {len(source_lines)} draft lines covered exactly once; zero release-ready units.")

def negative_tests():
    mutations = [
        lambda d: d.update(readyForIngest=True),
        lambda d: d.update(semanticAlignmentVerified=True),
        lambda d: d["source"].update(sha256="0" * 64),
        lambda d: d["counts"].update(NativeSecondPassVerified=1),
        lambda d: d["reviewNotes"].pop(),
        lambda d: d["pages"].pop(),
        lambda d: d["pages"][0].update(side="right"),
        lambda d: d["pages"][0]["draftLines"].append("unreviewed"),
        lambda d: d["units"].pop(),
        lambda d: d["units"][44].update(printedNumber=45),
        lambda d: d["units"][105].update(physicalSequence=35),
        lambda d: d["units"][0].update(readyForIngest=True),
        lambda d: d["units"][0].update(nativeTranscriptionVerified=True),
        lambda d: d["units"][0].update(bodyDraft=""),
        lambda d: d["units"][0]["segments"].append(d["units"][0]["segments"][0]),
        lambda d: d["units"][0]["segments"][0].update(text="changed"),
        lambda d: d["paratext"].pop(),
        lambda d: d["paratext"][-1]["segments"].pop(),
        lambda d: d["paratext"][0].update(readyForIngest=True),
        lambda d: d["units"][0].update(reviewRequired=False),
    ]
    for i, mutate in enumerate(mutations, 1):
        d = deepcopy(packet)
        mutate(d)
        try:
            validate(d)
        except (AssertionError, KeyError, IndexError):
            continue
        raise AssertionError(f"Mutation {i} should have failed")
    print(f"PASS: {len(mutations)} negative structural and release-gate tests.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--negative-tests", action="store_true")
    args = parser.parse_args()
    validate(packet)
    if args.negative_tests:
        negative_tests()
