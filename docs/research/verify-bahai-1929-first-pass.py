#!/usr/bin/env python3
"""Validate coverage, exact source locators, and non-ingest flags, not text accuracy."""
from pathlib import Path
from collections import Counter
import gzip
import hashlib
import json

ROOT = Path(__file__).resolve().parent
manifest_path = ROOT / "bahai-hidden-words-source-locators-v0.1.json"
manifest = json.loads(manifest_path.read_text())
packet = json.loads(gzip.decompress((ROOT / "bahai-hidden-words-1929-first-pass-v0.1.json.gz").read_bytes()))
assert packet["sourceLocatorManifestSha256"] == hashlib.sha256(manifest_path.read_bytes()).hexdigest()
assert packet["source"] == manifest["sourceEditions"][0]
assert packet["readyForIngest"] is False
assert packet["counts"] == {"EnglishFirstPassNumbered": 153, "EnglishSecondPassVerified": 0,
                            "NativeVerified": 0, "SemanticAlignmentVerified": 0,
                            "EnglishSourcePages": 52, "UnnumberedSegments": 6}
pages = {p["printPage"]: p for p in packet["pages"]}
assert len(pages) == len(packet["pages"]) == 52
assert sorted(pages) == [*range(3, 22), *range(23, 56)]
all_lines = {}
for n, page in pages.items():
    assert page["pdfPage"] == n // 2 + 1
    assert page["side"] == ("single" if n == 3 else "left" if n % 2 == 0 else "right")
    assert hashlib.sha256(page["draftText"].encode()).hexdigest() == page["draftSha256"]
    for i, line in enumerate(page["draftText"].splitlines(), 1):
        if line.strip():
            all_lines[n, i] = line
consumed = Counter()
def check_lines(lines):
    for line in lines:
        key = line["printPage"], line["line"]
        assert all_lines[key] == line["text"]
        consumed[key] += 1

assert len(packet["units"]) == len(manifest["units"]) == 153
for row, source in zip(packet["units"], manifest["units"]):
    assert (row["part"], row["number1929"]) == (source["part"], source["number1929"])
    assert row["sourceStart"] == source["english1929"]
    assert row["cairo1921StartLocator"] == source["cairo1921"]
    assert row["sourceEnd"]["printPage"] == row["bodyLines"][-1]["printPage"]
    assert row["sourceEnd"]["pdfPage"] == pages[row["sourceEnd"]["printPage"]]["pdfPage"]
    assert row["sourceEnd"]["side"] == pages[row["sourceEnd"]["printPage"]]["side"]
    assert row["startDraftLine"] == row["headingLines"][0]["line"]
    assert row["endDraftLine"] == row["bodyLines"][-1]["line"]
    assert row["bodyDiplomatic"] == "\n".join(line["text"] for line in row["bodyLines"])
    assert row["headingLines"][0]["text"].startswith(f'{row["number1929"]}. ')
    assert row["bodyLines"] and row["headingLines"]
    for k in ("readyForIngest", "secondReviewVerified", "nativeTranscriptionVerified",
              "semanticAlignmentVerified"):
        assert row[k] is False
    check_lines(row["headingLines"] + row["bodyLines"])

expected_paratext = {
    "arabic-opening": (3, 1), "persian-opening": (23, 1),
    "persian-prelude-20": (30, 20), "persian-prelude-37": (37, 37),
    "persian-prelude-48": (41, 48), "persian-closing": (55, None)
}
assert len(packet["paratext"]) == 6
for row in packet["paratext"]:
    assert row["readyForIngest"] is False
    assert (row["lines"][0]["printPage"], row["beforeNumber1929"]) == expected_paratext[row["id"]]
    assert row["draftText"] == "\n".join(line["text"] for line in row["lines"])
    check_lines(row["lines"])

assert set(consumed) == set(all_lines) and set(consumed.values()) == {1}
print(f"PASS: 52 pages, 153 exact numbered first-pass references, 6 paratexts, {len(all_lines)} draft lines covered once; zero release-ready records.")
