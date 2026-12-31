"""Validate metadata-only historical Iqán page comparison; no corpus text needed."""
import copy
import json
import math
import re
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = "bahai-iqan-source-locators-v0.1.json"
COMPARISON = "bahai-iqan-english-ocr-candidate-v0.1.json"
HASH = re.compile(r"[0-9a-f]{64}")


def verify(data, locator):
    assert data["status"] == "ocr-candidate-collation-only"
    assert len(data["pages"]) == len(locator["englishCandidatePageMap"]) == 190
    assert all(value is False for value in data["reviewGates"].values())
    assert data["reviewGates"] == locator["reviewGates"]
    editions = {row["id"]: row for row in locator["sourceEditions"]}
    for year in ("1907", "1915"):
        fingerprint = data["sourceFingerprints"][year]
        source = editions[f"iqan-en-chicago-{year}"]
        assert fingerprint["sha256"] == source["sha256"]
        assert fingerprint["pdfPages"] == source["pdfPages"]
    for i, (row, loc) in enumerate(zip(data["pages"], locator["englishCandidatePageMap"]), 1):
        kind = "body" if i <= 185 else "blank" if i == 186 else "glossary"
        for field, value in [("printedPage", i), ("english1907Pdf", i+12), ("english1915Pdf", i+6), ("kind", kind)]:
            assert row[field] == loc[field] == value
        for score in ("tokenSequenceAgreement", "firstAnchorAgreement", "lastAnchorAgreement"):
            assert isinstance(row[score], (int, float)) and math.isfinite(row[score]) and 0 <= row[score] <= 1
        for field in ("sourceTokenCount1907", "ocrTokenCount1915"):
            assert type(row[field]) is int and row[field] >= 0
        for field in ("english1907NormalizedSha256", "ocr1915NormalizedSha256"):
            assert HASH.fullmatch(row[field])
        if i <= 185 and row["tokenSequenceAgreement"] < 0.98:
            assert row["visualReview"]
        # Keep this packet metadata-only; raw OCR and transcription are excluded.
        assert set(row) == {"printedPage","english1907Pdf","english1915Pdf","sourceTokenCount1907","ocrTokenCount1915","tokenSequenceAgreement","firstAnchorAgreement","lastAnchorAgreement","english1907NormalizedSha256","ocr1915NormalizedSha256","kind","visualReview"}
    body = data["pages"][:185]
    s = data["summary"]
    assert s["bodyPages"] == 185 and s["blankPages"] == 1 and s["glossaryPages"] == 4
    assert s["bodyMedian"] == statistics.median(row["tokenSequenceAgreement"] for row in body)
    assert s["bodyMin"] == min(row["tokenSequenceAgreement"] for row in body)
    assert s["bodyAtLeast0_98"] == sum(row["tokenSequenceAgreement"] >= 0.98 for row in body)
    assert s["bodyExactNormalized"] == sum(row["tokenSequenceAgreement"] == 1 for row in body)
    weight = lambda r: r["sourceTokenCount1907"] + r["ocrTokenCount1915"]
    assert s["bodyWeightedAgreement"] == round(sum(weight(r)*r["tokenSequenceAgreement"] for r in body)/sum(weight(r) for r in body),5)
    assert s["below0_98BodyPages"] == [r["printedPage"] for r in body if r["tokenSequenceAgreement"] < .98]
    assert s["manualTargetedPagePairs"] == sum(r["visualReview"] is not None for r in data["pages"])
    assert data["pages"][185]["sourceTokenCount1907"] == 0
    assert data["pages"][185]["visualReview"]


if __name__ == "__main__":
    data = json.loads((ROOT / COMPARISON).read_text())
    locator = json.loads((ROOT / SOURCE).read_text())
    verify(data, locator)
    mutations = [
        lambda d: d["reviewGates"].update(readyForIngest=True),
        lambda d: d["sourceFingerprints"]["1915"].update(sha256="x"*64),
        lambda d: d["pages"].pop(),
        lambda d: d["pages"][10].update(english1915Pdf=99),
        lambda d: d["pages"][185].update(kind="body"),
        lambda d: d["pages"][21].update(visualReview=None),
        lambda d: d["pages"][6].update(ocr1915NormalizedSha256="not a hash"),
        lambda d: d["pages"][6].update(rawOcr="excluded"),
        lambda d: d["pages"][6].update(tokenSequenceAgreement=1.2),
        lambda d: d["summary"].update(bodyAtLeast0_98=185),
    ]
    for index, mutate in enumerate(mutations, 1):
        changed = copy.deepcopy(data)
        mutate(changed)
        try:
            verify(changed, locator)
        except (AssertionError, KeyError, TypeError):
            continue
        raise AssertionError(f"negative mutation {index} unexpectedly passed")
    print(f"Iqán: 190 page locators, all draft gates false, {len(mutations)} negative cases rejected")
