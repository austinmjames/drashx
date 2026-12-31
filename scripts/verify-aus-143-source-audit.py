#!/usr/bin/env python3
"""Validate the quarantined historical-source research manifest, not its translations."""
import argparse
import copy
import hashlib
import json
import pathlib
import re
import unicodedata
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "docs/research/aus-143-sira-nahj-source-audit.json"
SOURCE_IDS = {
    "sira-wustenfeld-1858-pt1": ("sira", 1858, 552),
    "sira-wustenfeld-1859-pt2": ("sira", 1859, 498),
    "nahj-abduh-1885-a": ("nahj", 1885, 436),
    "nahj-abduh-1885-b": ("nahj", 1885, 439),
    "sira-wustenfeld-uchicago": ("sira", 1858, 1392),
}
EXPECTED_FLAGS = {
    "visualFirstPass", "sameEditionSecondScan", "independentArabicReviewer",
    "independentEnglishReviewer", "canonicalAlignment", "allowIngest",
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def verify(data, pdf_dir=None):
    require(data["ticket"] == "AUS-143", "ticket")
    require(data["schemaVersion"] == "0.3.0-research-only", "schema")
    require(data["ingestReady"] is False, "manifest must remain quarantined")
    require(data["targetCuratedCount"] == data["actualDraftCount"] == 50, "count")
    sources = data["sourceEditions"]
    require(len(sources) == len(SOURCE_IDS), "source count")
    lookup = {s["id"]: s for s in sources}
    require(set(lookup) == set(SOURCE_IDS), "source IDs")
    require(len({s["sha256"] for s in sources}) == 5, "distinct exact scans")
    for source_id, source in lookup.items():
        work, year, pages = SOURCE_IDS[source_id]
        require(source["work"] == work and source["datePrinted"] == str(year), "edition")
        require(source["allowIngest"] is False, "source ingest gate")
        require(source["pdfPages"] == pages, "edition page count")
        require(1 <= source["titlePage"] <= pages, "title locator")
        require(re.fullmatch(r"[a-f0-9]{64}", source["sha256"]) is not None, "sha")
        require(source["bytes"] > 0 and (source["url"].startswith("https://archive.org/download/") or source["url"] == "https://storage.lib.uchicago.edu/pres/2007/pres2007-0301.pdf"), "source metadata")
        anchor_keys = [(a["pdf"], a["printed"], a.get("part")) for a in source["verifiedPageAnchors"]]
        require(len(anchor_keys) == len(set(anchor_keys)), "duplicate anchor")
        require(all(isinstance(a[0], int) and 1 <= a[0] <= pages for a in anchor_keys), "anchor PDF range")
        if pdf_dir:
            filename = pathlib.Path(source["file"])
            require(filename.name == str(filename), "source filename traversal")
            file = pdf_dir / filename
            require(file.stat().st_size == source["bytes"], "exact PDF byte count")
            require(hashlib.sha256(file.read_bytes()).hexdigest() == source["sha256"], "exact PDF digest")

    def matches(source, pdf, printed, part=None):
        return any(a["pdf"] == pdf and a["printed"] == printed and a.get("part") == part
                   for a in source["verifiedPageAnchors"])

    rows = data["rows"]
    require(len(rows) == 50 and Counter(r["work"] for r in rows) == {"sira": 25, "nahj": 25}, "balanced count")
    require(len(set(r["id"] for r in rows)) == 50, "duplicate ID")
    require(len(set(r["arabicDraft"] for r in rows)) == 50, "duplicate text")
    require(len(set(r["englishDraft"] for r in rows)) == 50, "duplicate translation")
    for row in rows:
        work = row["work"]
        require(re.fullmatch(fr"aus143-{work}-0[01-2][0-9]", row["id"]) is not None, "stable ID")
        require(row["unitType"] in {"curated_contiguous_excerpt", "complete_saying"}, "unit type")
        loc = row["locator"]
        src = lookup[loc["sourceId"]]
        require(src["work"] == work and loc["sourceId"] not in {"nahj-abduh-1885-b", "sira-wustenfeld-uchicago"}, "wrong edition")
        require(isinstance(loc["printedPage"], str) and loc["printedPage"].isdigit(), "printed locator")
        require(matches(src, loc["pdfPage"], loc["printedPage"], loc.get("printedPart")), "unverified source anchor")
        require(bool(loc["headingOrContext"].strip()) and bool(row["contextNote"].strip()), "context")
        require(bool(row["title"].strip()), "title")
        for name in ("arabicDraft", "englishDraft"):
            val = row[name]
            require(val.strip() == val and len(val) > 10, "empty text")
            require(unicodedata.is_normalized("NFC", val), "non-NFC")
            require(not any(unicodedata.category(ch) in {"Cc", "Cf"} or ch == "\ufffd" for ch in val), "control or replacement char")
            require("<" not in val and ">" not in val, "markup")
        require(any("\u0600" <= ch <= "\u06ff" for ch in row["arabicDraft"]), "missing Arabic")
        require(not any("\u0600" <= ch <= "\u06ff" for ch in row["englishDraft"]), "English field contains Arabic script")
        flags = row["verification"]
        require(set(flags) == EXPECTED_FLAGS and flags["visualFirstPass"] is True, "review flags")
        for f in ("independentArabicReviewer", "independentEnglishReviewer", "canonicalAlignment", "allowIngest"):
            require(flags[f] is False, "premature approval")
        if work == "nahj":
            require(loc["printedPart"] in {"I", "II"}, "part required")
            require(flags["sameEditionSecondScan"] is True, "parallel scan check")
            alternate = loc["parallelScan"]
            require(alternate["sourceId"] == "nahj-abduh-1885-b", "alternate scan identity")
            require(matches(lookup[alternate["sourceId"]], alternate["pdfPage"], loc["printedPage"], loc["printedPart"]), "alternate source anchor")
        else:
            require("printedPart" not in loc and flags["sameEditionSecondScan"] is True, "Sira paired scan check")
            alternate = loc["parallelScan"]
            require(alternate["sourceId"] == "sira-wustenfeld-uchicago", "alternate source identity")
            require(matches(lookup[alternate["sourceId"]], alternate["pdfPage"], loc["printedPage"]), "alternate source anchor")
    for work in ("sira", "nahj"):
        require({r["id"] for r in rows if r["work"] == work} == {f"aus143-{work}-{i:03d}" for i in range(1, 26)}, "ID series")
    require(len(data["remainingGates"]) >= 5, "release gate inventory")
    return {"sources": len(sources), "drafts": len(rows), "sira": 25, "nahj": 25,
            "source_anchors": sum(len(s["verifiedPageAnchors"]) for s in sources),
            "nahj_same_edition_parallel": 25, "sira_same_edition_parallel":25, "independent_reviews": 0, "ingest_ready": False,
            "exact_pdf_fingerprints": bool(pdf_dir)}


def self_test(data):
    def replace(path, val):
        def mutate(d):
            target = d
            for key in path[:-1]:
                target = target[key]
            target[path[-1]] = val
        return mutate

    attacks = [
        replace(["ingestReady"], True), replace(["actualDraftCount"], 49),
        replace(["sourceEditions", 0, "datePrinted"], "1955"),
        replace(["sourceEditions", 0, "allowIngest"], True),
        replace(["sourceEditions", 0, "sha256"], "unknown"),
        replace(["sourceEditions", 0, "titlePage"], 999),
        replace(["rows", 0, "id"], data["rows"][1]["id"]),
        replace(["rows", 0, "arabicDraft"], data["rows"][1]["arabicDraft"]),
        replace(["rows", 0, "englishDraft"], "<script>bad script</script>"),
        replace(["rows", 0, "arabicDraft"], "not in Arabic at all"),
        replace(["rows", 0, "locator", "pdfPage"], 0),
        replace(["rows", 0, "locator", "printedPage"], "9999"),
        replace(["rows", 0, "locator", "printedPart"], "II"),
        replace(["rows", 0, "locator", "parallelScan", "pdfPage"], 435),
        replace(["rows", 0, "verification", "allowIngest"], True),
        replace(["rows", 0, "verification", "independentEnglishReviewer"], True),
        replace(["rows", 0, "verification", "sameEditionSecondScan"], False),
        replace(["rows", -1, "verification", "sameEditionSecondScan"], False),
        replace(["rows", -1, "locator", "parallelScan", "sourceId"], "nahj-abduh-1885-b"),
        replace(["rows", -1, "locator", "parallelScan", "pdfPage"], 772),
    ]
    for i, attack in enumerate(attacks, 1):
        bad = copy.deepcopy(data)
        attack(bad)
        try:
            verify(bad)
        except (ValueError, KeyError):
            continue
        raise AssertionError(f"negative test {i} accepted")
    return len(attacks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf-dir", type=pathlib.Path)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    summary = verify(data, args.pdf_dir)
    if args.self_test:
        summary["negative_tests"] = self_test(data)
    print(json.dumps(summary, sort_keys=True))
