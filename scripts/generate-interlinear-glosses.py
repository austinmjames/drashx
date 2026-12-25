"""Generate server-only Hebrew reader labels from the licensed Strong lexicon already in Git.
Run: git show d6a76a5:lexicon.xml | python scripts/generate-interlinear-glosses.py
Source: James Strong (1894, public domain), Open Scriptures Hebrew Lexicon transcription (CC BY 4.0).
https://github.com/openscriptures/HebrewLexicon and https://creativecommons.org/licenses/by/4.0/
The full source gloss remains unchanged. Labels are primary dictionary senses, not translations.
"""
import json, re, sys, xml.etree.ElementTree as ET
from pathlib import Path

ns = {"s": "http://openscriptures.github.com/morphhb/namespace"}
root = ET.fromstring(sys.stdin.buffer.read())
labels = {}
def clean(v):
    v = re.sub(r"\s+", " ", v).strip().rstrip(".")
    return v if v and len(v) <= 38 and len(v.split()) <= 7 and not re.search(r"[\[\]…×+]", v) and "..." not in v and v.count("(") == v.count(")") else None
for entry in root.findall("s:entry", ns):
    identifier = entry.attrib.get("id", "")
    if not re.fullmatch(r"H\d+", identifier):
        continue
    meaning = entry.find("s:meaning", ns)
    defs = meaning.findall(".//s:def", ns) if meaning is not None else []
    first = next((label for d in defs if (label := clean("".join(d.itertext())))), None)
    # Use a whole first usage term only when it is standalone.
    if not first:
        usage = entry.find("s:usage", ns)
        raw = "".join(usage.itertext()) if usage is not None else ""
        first = clean(re.split(r"[,;]", raw, 1)[0])
        if first and re.search(r"[()]", first):
            first = None
    if first:
        labels[identifier] = first
# Reviewed labels from these source entries. H853 describes an untranslated object marker.
labels.update({"H7225": "beginning", "H1254": "create", "H430": "God", "H853": "object marker", "H8064": "heavens", "H776": "earth"})
Path("data/interlinear-hebrew-labels.json").write_text(json.dumps(labels, ensure_ascii=False, separators=(",", ":")) + "\n")
print(f"Generated {len(labels)} primary lexicon labels; no source definitions edited")
