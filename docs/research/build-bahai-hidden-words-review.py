#!/usr/bin/env python3
"""Build a strictly non-ingest OCR review packet from pinned historical scans.

Requires locally generated page crops and Tesseract TXT/TSV passes. No modern
edition, remote OCR, or language-model reconstruction is used. OCR order and
typographical errors are intentionally retained for facsimile review.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import csv
import gzip
import hashlib
import json
import re

HERE = Path(__file__).resolve().parent
LOCATORS = HERE / "bahai-hidden-words-source-locators-v0.1.json"
MANUAL = {30: [3, 22], 39: [7, 24], 43: [9, 25], 48: [1, 10, 24], 53: [3, 14, 22]}
# Only for identifying possible heading lines, never for candidate text.
ART = {'|', '||', '_', '~', '—', '-', '[', ']', '{', '}', '«', '»', '/', '\\'}
MODEL_HASHES = {
    "tessdata/ara.traineddata": "ab9d157d8e38ca00e7e39c7d5363a5239e053f5b0dbdb3167dde9d8124335896",
    "tessdata/fas.traineddata": "99e420969b5ddd2cb135b416316a7ed417c59c4faf9e0d28941348f6448114df",
    "tessdata/eng.traineddata": "8280aed0782fe27257a68ea10fe7ef324ca0f8d85bd2fd145d1c2b560bcb66ba",
    "tessdata_fast/ara.traineddata": "e3206d3dc87fd50c24a0fb9f01838615911d25168f4e64415244b67d2bb3e729",
    "tessdata_fast/eng.traineddata": "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
    "tessdata_fast/fas.traineddata": "db1c0a91208aff00d3cf1ed2c1d23f76419afd5f024688b4f71adc3f2ce4a505",
}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def page_lines(path):
    # Preserve raw recognized words, including OCR artifacts. Derive separate
    # heading-detection strings from the same line groups.
    groups = defaultdict(list)
    with path.open(encoding="utf-8") as f:
        for r in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            if r["level"] != "5" or not r["text"].strip():
                continue
            groups[(r["block_num"], r["par_num"], r["line_num"])].append(
                (r["text"].strip(), int(r["left"]), int(r["top"]),
                 int(r["width"]), int(r["height"]), float(r["conf"]))
            )
    raw, detection = [], []
    for key, words in groups.items():
        x = min(w[1] for w in words)
        y = min(w[2] for w in words)
        right = max(w[1] + w[3] for w in words)
        bottom = max(w[2] + w[4] for w in words)
        id = ":".join(key)
        raw.append({"id": id, "bbox": [x, y, right, bottom],
                    "text": " ".join(w[0] for w in words),
                    "meanOCRConfidence": round(sum(w[5] for w in words) / len(words), 1)})
        keep = [w for w in words if w[0] not in ART]
        if keep:
            detection.append({"id": id, "y": min(w[2] for w in keep),
                              "text": " ".join(w[0] for w in keep)})
    return raw, sorted(detection, key=lambda r: r["y"])


def heading_indices(lines):
    return [i for i, r in enumerate(lines)
            if re.match(r"^[^A-Z]{0,8}(?:O[QO]?|0|©|ALAS)\s*[A-Z]", r["text"])
            and len(re.findall("[a-z]", r["text"])) <= 3
            and len(r["text"]) < 100]


def build(root):
    locator = json.loads(LOCATORS.read_text())
    for edition, filename in zip(locator["sourceEditions"],
                                 ["hidden-words-1929.pdf", "hidden-words-1921.pdf"]):
        p = root / filename
        assert p.stat().st_size == edition["bytes"] and sha(p) == edition["sha256"], filename
    for filename, expected in MODEL_HASHES.items():
        assert sha(root / filename) == expected, filename

    expected = defaultdict(list)
    for row in locator["units"]:
        expected[row["english1929"]["printPage"]].append(row)
    pages, anchors = [], {}
    for edition, printed_pages in (("en", [*range(3, 22), *range(23, 56)]),
                                  ("native", range(3, 49))):
        for p in printed_pages:
            key = f"{edition}-{p:02}"
            crop = json.loads((root / f"{key}.crop.json").read_text())
            primary = "raw-best" if edition == "en" else "candidate-best"
            raw, detection = page_lines(root / f"{key}.{primary}.tsv")
            alternate = root / f"{key}.raw-fast.txt"
            primary_txt = root / f"{key}.{primary}.txt"
            page = {"key": key, "sourceCrop": crop, "primaryMode": primary,
                    "primaryOCRText": primary_txt.read_text(),
                    "primaryOCRTextSha256": sha(primary_txt),
                    "alternateMode": "raw-fast",
                    "alternateOCRText": alternate.read_text(),
                    "alternateOCRTextSha256": sha(alternate),
                    "rawPrimaryTsvSha256": sha(root / f"{key}.{primary}.tsv"),
                    "anchorBasis": "unverified-ocr-line-locator",
                    "readyForIngest": False}
            if edition == "en":
                page["primaryLines"] = raw
                selected = MANUAL.get(p, heading_indices(detection))
                assert len(selected) == len(expected[p]), (p, selected, len(expected[p]))
                for row, index in zip(expected[p], selected):
                    d = detection[index]
                    actual = next(r for r in raw if r["id"] == d["id"])
                    anchors[(row["part"], row["number1929"])] = {
                        "pageKey": key, "lineId": actual["id"], "yPixels": d["y"],
                        "rawOCRHeadingLine": actual["text"],
                        "basis": "manually disambiguated candidate" if p in MANUAL else "heading heuristic + known printed start count",
                    }
            else:
                page["primaryCropPixelBounds"] = json.loads(
                    (root / f"{key}.candidate.json").read_text())["candidatePixelBounds"]
                page["anchorBasis"] = "page-only; handwritten OCR unreliable; no unit alignment"
            pages.append(page)

    rows = []
    physical = {}
    for part in ("Arabic", "Persian"):
        source_order = sorted((r for r in locator["units"] if r["part"] == part),
                              key=lambda r: r["cairo1921"]["logicalSequence"])
        for j, row in enumerate(source_order):
            start = row["cairo1921"]["printPage"]
            finish = source_order[j+1]["cairo1921"]["printPage"] if j+1 < len(source_order) else (16 if part == "Arabic" else 48)
            physical[(part, row["number1929"])] = [f"native-{p:02}" for p in range(start, finish+1)]
    for j, row in enumerate(locator["units"]):
        part, n = row["part"], row["number1929"]
        start = anchors[(part, n)]
        nextrow = locator["units"][j+1] if j+1 < len(locator["units"]) else None
        end = anchors[(part, n+1)] if nextrow and nextrow["part"] == part else None
        start_page = row["english1929"]["printPage"]
        end_page = nextrow["english1929"]["printPage"] if end else (21 if part == "Arabic" else 54)
        # Source windows include the next heading page, not a reviewed end
        # boundary. The original-language windows use physical Cairo order.
        rows.append({
            "part": part, "number1929": n, "originalLanguage": row["originalLanguage"],
            "english1929": row["english1929"], "cairo1921": row["cairo1921"],
            "englishOCRStartCandidate": start, "nextEnglishOCRStartCandidate": end,
            "englishReviewPages": [f"en-{p:02}" for p in range(start_page, end_page+1)],
            "nativeReviewPages": physical[(part, n)],
            "reviewNote": row.get("reviewNote"),
            "reviewState": "unverified-ocr-candidate", "readyForIngest": False,
            "manualEnglishTranscriptionVerified": False,
            "manualNativeTranscriptionVerified": False,
            "semanticAlignmentVerified": False,
        })
    return {
        "schemaVersion": "0.1.0", "ticket": "AUS-142", "work": locator["work"],
        "status": "unverified-ocr-review-only", "readyForIngest": False,
        "sourceLocatorManifestSha256": sha(LOCATORS),
        "sourceEditions": locator["sourceEditions"], "sourceStatus": locator["sourceStatus"],
        "ocr": {"engine": "Tesseract 5.5.0", "modelSHA256": MODEL_HASHES,
                "renderScale": 4, "psm": 6,
                "warning": "OCR is not transcription. Primary and alternate recognized strings can omit, misread, or add text. Confidence is not verification. English heading candidates are navigation aids only; native OCR is page-level only."},
        "paratext": locator["paratext"], "pages": pages, "units": rows,
        "verifiedTextUnits": 0,
    }


def verify(packet):
    loc = json.loads(LOCATORS.read_text())
    assert packet["sourceLocatorManifestSha256"] == sha(LOCATORS)
    assert packet["readyForIngest"] is False and packet["verifiedTextUnits"] == 0
    keys = {p["key"]: p for p in packet["pages"]}
    assert len(keys) == len(packet["pages"]) == 98
    assert sum(p.startswith("en-") for p in keys) == 52
    assert sum(p.startswith("native-") for p in keys) == 46
    assert len(packet["units"]) == len(loc["units"]) == 153
    for p in keys.values():
        assert p["readyForIngest"] is False
        for f in ("primary", "alternate"):
            assert hashlib.sha256(p[f+"OCRText"].encode()).hexdigest() == p[f+"OCRTextSha256"]
        assert p["primaryOCRText"].strip(), p["key"]
    for row, expected in zip(packet["units"], loc["units"]):
        for k in ("part", "number1929", "originalLanguage", "english1929", "cairo1921"):
            assert row[k] == expected[k], (row["part"], row["number1929"], k)
        for k in ("readyForIngest", "manualEnglishTranscriptionVerified",
                  "manualNativeTranscriptionVerified", "semanticAlignmentVerified"):
            assert row[k] is False
        assert row["reviewState"] == "unverified-ocr-candidate"
        start = row["englishOCRStartCandidate"]
        page = keys[start["pageKey"]]
        assert any(a["id"] == start["lineId"] and a["text"] == start["rawOCRHeadingLine"]
                   for a in page["primaryLines"])
        for k in row["englishReviewPages"] + row["nativeReviewPages"]:
            assert k in keys
        assert row["nativeReviewPages"][0] == f'native-{row["cairo1921"]["printPage"]:02}'
        assert row["englishReviewPages"][0] == start["pageKey"]
        assert row["englishReviewPages"][0] == f'en-{row["english1929"]["printPage"]:02}'
    assert len({(r["englishOCRStartCandidate"]["pageKey"],
                 r["englishOCRStartCandidate"]["lineId"]) for r in packet["units"]}) == 153
    assert len({(r["part"], r["number1929"]) for r in packet["units"]}) == 153
    assert len({(r["part"], r["cairo1921"]["logicalSequence"]) for r in packet["units"]}) == 153
    print("PASS: 98 source-page OCR candidates, 153 English start candidates, 153 native physical page windows; 0 verified or ingest-ready texts.")


def verify_worksheet(packet, path):
    with path.open(encoding="utf-8", newline="") as f:
        worksheet = list(csv.DictReader(f))
    assert len(worksheet) == 153
    for row, unit in zip(worksheet, packet["units"]):
        assert row["part"] == unit["part"]
        assert int(row["number1929"]) == unit["number1929"]
        assert row["originalLanguage"] == unit["originalLanguage"]
        assert row["englishCandidatePages"].split(";") == unit["englishReviewPages"]
        assert row["nativeCandidatePages"].split(";") == unit["nativeReviewPages"]
        assert row["englishOCRStartLine"] == unit["englishOCRStartCandidate"]["lineId"]
        assert int(row["englishOCRStartYPixels"]) == unit["englishOCRStartCandidate"]["yPixels"]
        assert int(row["cairo1921LogicalSequence"]) == unit["cairo1921"]["logicalSequence"]
        assert int(row["cairo1921PrintedNumber"]) == unit["cairo1921"]["printedNumber"]
        for field in ("verifiedEnglishTranscription", "verifiedNativeTranscription",
                      "englishEndLocator", "nativeEndLocator", "semanticAlignment",
                      "rightsReview", "reviewer"):
            assert not row[field], (row["part"], row["number1929"], field)
        assert row["status"] == "unverified"
    print("PASS: all 153 worksheet rows match the review packet; review fields remain blank.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path)
    parser.add_argument("--packet", type=Path, default=HERE / "bahai-hidden-words-ocr-review-v0.1.json.gz")
    args = parser.parse_args()
    if args.source_dir:
        data = build(args.source_dir)
        verify(data)
        args.packet.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))
    packet = json.loads(gzip.decompress(args.packet.read_bytes()))
    verify(packet)
    if args.packet == HERE / "bahai-hidden-words-ocr-review-v0.1.json.gz":
        verify_worksheet(packet, HERE / "bahai-hidden-words-manual-review-v0.1.csv")
