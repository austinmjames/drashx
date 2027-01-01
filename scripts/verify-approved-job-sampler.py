#!/usr/bin/env python3
"""Verify the six published Job sampler images against the owner-approved private PDF.

Requires PyMuPDF 1.26.6 and Pillow 13.0.0 (the verified renderer versions).
No PDF is copied or uploaded; no output images or repository files are changed.
Pass the privately retained, approved proof file on the command line.
"""
import argparse
import hashlib
import io
import re
from pathlib import Path

import fitz
from PIL import Image

APPROVED_SHA256 = "b5e6629ec72d34f5b36a80a18f04e8ece0ba0354fa7a7a3f0af63e747760deb2"
PAGES = (18, 19, 184, 185, 328, 329)
ASSETS = Path(__file__).resolve().parents[1] / "public/marketing/job-study/pages"
# Physical page numbers differ from the printed introduction/Scripture numbering.
CONTENTS_ENTRIES = (
    ("iii", 5, "Introduction to the Book of Job"),
    ("v", 7, "The Structure of Job"),
    ("viii", 10, "The Speeches in Job"),
    ("x", 12, "Job in Ancient Near Eastern Context"),
    ("xii", 14, "Whirlwind and East Wind"),
    ("303", 320, "Glossary"),
    ("311", 328, "The geography of Job"),
    ("312", 329, "Timeline A:"),
    ("316", 333, "Timeline B:"),
    ("319", 336, "Map and timeline sources"),
)


def spans(page: fitz.Page) -> list[dict]:
    return [span for block in page.get_text("dict")["blocks"]
            for line in block.get("lines", []) for span in line["spans"]]


def printed_footer(page: fitz.Page, label: str) -> bool:
    return any(span["text"].strip() == label and span["bbox"][1] > 665
               for span in spans(page))


def verify_contents(pdf: fitz.Document) -> None:
    rows = re.findall(r"Chapter\s+(\d+)\s+(\d+)", pdf[2].get_text())
    if [int(chapter) for chapter, _ in rows] != list(range(1, 43)):
        raise ValueError("Unexpected chapter contents entries")
    for chapter, locator in rows:
        page = pdf[16 + int(locator)]
        headings = [span for span in spans(page)
                    if span["text"].strip() == chapter and span["size"] >= 14]
        if len(headings) != 1 or not printed_footer(page, locator):
            raise ValueError(f"Incorrect printed chapter locator {chapter}: {locator}")
    for locator, page_number, title in CONTENTS_ENTRIES:
        page = pdf[page_number - 1]
        if title not in page.get_text() or not printed_footer(page, locator):
            raise ValueError(f"Incorrect article or appendix locator {title}: {locator}")
    print("42 chapter and 10 article/appendix locators match the printed pages.")


def verify(proof: Path, assets: Path) -> None:
    if hashlib.sha256(proof.read_bytes()).hexdigest() != APPROVED_SHA256:
        raise ValueError("Not the exact approved Job Study Edition PDF")
    with fitz.open(proof) as pdf:
        if len(pdf) != 338:
            raise ValueError("Unexpected approved proof page count")
        for page in pdf:
            if tuple(page.rect) != (0.0, 0.0, 504.0, 720.0):
                raise ValueError(f"Unexpected 7×10-inch trim at page {page.number + 1}")
            text = page.get_text()
            if "\ufffd" in text or "\x00" in text:
                raise ValueError(f"Replacement or NUL character at page {page.number + 1}")
        verify_contents(pdf)
        for number in PAGES:
            pix = pdf[number - 1].get_pixmap(dpi=100, alpha=False)
            if (pix.width, pix.height) != (700, 1000):
                raise ValueError(f"Unexpected sampler dimensions on page {number}")
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            buffer = io.BytesIO()
            image.save(buffer, format="WEBP", quality=88, method=5)
            expected = assets / f"{number:03}.webp"
            if buffer.getvalue() != expected.read_bytes():
                raise ValueError(f"Sampler page {number} differs from the approved proof")
            print(f"Approved proof page {number}: exact published WebP bytes")
    print("All six approved Job sampler pages match; private PDF unchanged.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proof", type=Path, required=True)
    parser.add_argument("--assets", type=Path, default=ASSETS,
                        help="Optional read-only sampler asset directory")
    args = parser.parse_args()
    verify(args.proof, args.assets)
