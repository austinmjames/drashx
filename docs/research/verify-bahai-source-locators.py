#!/usr/bin/env python3
"""Validate the AUS-142 locator artifact, not text transcription or legal status."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--source-dir", type=Path, help="Optional directory with previously acquired historical PDFs.")
args = p.parse_args()
path = Path(__file__).with_name("bahai-hidden-words-source-locators-v0.1.json")
data = json.loads(path.read_text(encoding="utf-8"))
assert data["status"] == "locator-audit-only"
assert data["counts"] == {"Arabic": 71, "Persian": 82, "numberedUnits": 153, "transcribedUnits": 0}
rows = data["units"]
assert len(rows) == 153
assert Counter(row["part"] for row in rows) == {"Arabic": 71, "Persian": 82}
assert len({(r["part"], r["number1929"]) for r in rows}) == len(rows)
assert len({(r["part"], r["cairo1921"]["logicalSequence"]) for r in rows}) == len(rows)
for part, language, count in [("Arabic", "ar", 71), ("Persian", "fa", 82)]:
    part_rows = [r for r in rows if r["part"] == part]
    assert [r["number1929"] for r in part_rows] == list(range(1, count + 1))
    for r in part_rows:
        assert set(r) <= {"part", "originalLanguage", "number1929", "english1929", "cairo1921", "reviewNote"}
        assert r["originalLanguage"] == language
        en, native, num = r["english1929"], r["cairo1921"], r["number1929"]
        expected_seq = num if part == "Arabic" or num <= 34 else 82 if num == 35 else num - 1
        assert native["logicalSequence"] == expected_seq
        assert native["printedNumber"] == (54 if part == "Arabic" and num == 45 else expected_seq)
        assert en["pdfPage"] == en["printPage"] // 2 + 1
        assert 2 <= en["pdfPage"] <= 28 and en["side"] == ("single" if en["printPage"] == 3 else "left" if en["printPage"] % 2 == 0 else "right")
        assert native["pdfPage"] == native["printPage"] // 2 + 34
        assert 35 <= native["pdfPage"] <= 58 and native["side"] == ("right" if native["printPage"] % 2 == 0 else "left")
        assert (3 <= en["printPage"] <= 21 and 3 <= native["printPage"] <= 16) if part == "Arabic" else (23 <= en["printPage"] <= 54 and 17 <= native["printPage"] <= 47)
assert len(data["paratext"]) == 3
if args.source_dir:
    for row, filename in zip(data["sourceEditions"], ["hidden-words-1929.pdf", "hidden-words-1921.pdf"], strict=True):
        raw = (args.source_dir / filename).read_bytes()
        assert raw.startswith(b"%PDF-") and len(raw) == row["bytes"]
        assert hashlib.sha256(raw).hexdigest() == row["sha256"]
    print("Both local historical source bytes match pinned SHA256 and sizes.")
print("153 distinct logical locators, 71 Arabic + 82 Persian, exact source-number exceptions and scan-page/side formulas PASS. No transcription or full semantic verification asserted.")
