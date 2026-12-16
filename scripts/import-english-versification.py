"""Generate a compact English-to-Hebrew map from the pinned UBS eng.vrs."""
import argparse
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/versification/english.json"
HASH = "003981c7f43c69b73b60d40a3f35f72e7ee017a686a6fb206f19a1b721157541"
CODES = dict(zip(
    "GEN EXO LEV NUM DEU JOS JDG 1SA 2SA 1KI 2KI ISA JER EZK HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL PSA PRO JOB SNG RUT LAM ECC EST DAN EZR NEH 1CH 2CH".split(),
    "Gen Exod Lev Num Deut Josh Judg 1Sam 2Sam 1Kgs 2Kgs Isa Jer Ezek Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Ps Prov Job Song Ruth Lam Eccl Esth Dan Ezra Neh 1Chr 2Chr".split(),
    strict=True,
))
SPAN = r"([1-3A-Z][A-Z0-9]{2}) (\d+):(\d+)[a-z]?(?:-(\d+))?"
cl = argparse.ArgumentParser()
cl.add_argument("source", type=Path)
cl.add_argument("--check", action="store_true")
args = cl.parse_args()
source = args.source.read_bytes()
if hashlib.sha256(source).hexdigest() != HASH:
    raise SystemExit("Unexpected UBS source checksum")
canonical = {}
for f in (ROOT / "data/texts/tanakh").glob("*.json"):
    book = json.loads(f.read_text())
    canonical[book["osis"]] = {v["osisId"].split(".", 1)[1] for v in book["verses"]}
assert set(canonical) == set(CODES.values())

counts = {}
explicit = defaultdict(lambda: defaultdict(set))
occupied_english = defaultdict(set)
blocked_english = defaultdict(set)
blocked_hebrew = defaultdict(set)

def addresses(chapter, first, last):
    return [f"{chapter}.{i}" for i in range(int(first), int(last or first) + 1)]

for line in source.decode("utf-8-sig").splitlines():
    line = line.strip()
    if not line:
        continue
    if " = " not in line:
        parts = line.split()
        if parts[0] in CODES:
            counts[CODES[parts[0]]] = {int(c): int(v) for c, v in (pair.split(":") for pair in parts[1:])}
        continue
    split_comment = "no support for splits" in line
    if line.startswith("#") and not split_comment:
        continue
    ln = line.lstrip("# ").split("  #", 1)[0]
    match = re.fullmatch(SPAN + r" = " + SPAN, ln)
    if not match:
        if ln.split()[0] in CODES:
            raise ValueError(f"Unsupported active Hebrew mapping: {line}")
        continue
    a, c, v, end, b, d, w, other_end = match.groups()
    if a not in CODES and b not in CODES:
        continue
    if a != b:
        raise ValueError(f"Unsupported cross-book correspondence: {line}")
    osis = CODES[a]
    english = addresses(c, v, end)
    hebrew = addresses(d, w, other_end)
    occupied_english[osis].update(english)
    if split_comment or len(english) != len(hebrew):
        blocked_english[osis].update(english)
        blocked_hebrew[osis].update(hebrew)
        continue
    for en, he in zip(english, hebrew, strict=True):
        if he in canonical[osis]:
            explicit[osis][he].add(en)

out = {}
mapped = 0
for osis in CODES.values():
    assert osis in counts
    aliases = {}
    unavailable = []
    reverse = defaultdict(set)
    for he in sorted(canonical[osis], key=lambda key: tuple(map(int, key.split(".")))):
        c, v = map(int, he.split("."))
        candidates = sorted(explicit[osis][he], key=lambda key: tuple(map(int, key.split(".")))) if he in explicit[osis] else []
        if not candidates and he not in occupied_english[osis] and 1 <= v <= counts[osis].get(c, 0):
            candidates = [he]
        if he in blocked_hebrew[osis] or not candidates or any(en in blocked_english[osis] for en in candidates):
            unavailable.append(he)
        else:
            for en in candidates:
                d, w = map(int, en.split("."))
                assert 0 <= w <= counts[osis][d], (osis, en)
                reverse[en].add(he)
            mapped += 1
            if candidates != [he]:
                aliases[he] = candidates
    unmapped_english = [f"{c}.{v}" for c, length in counts[osis].items()
                        for v in range(1, length + 1) if f"{c}.{v}" not in reverse]
    out[osis] = {"counts": counts[osis], "aliases": aliases, "unavailable": unavailable,
                 "unmappedEnglish": unmapped_english}

body = json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n"
if args.check:
    if OUTPUT.read_text() != body:
        raise SystemExit("Regenerated numbering map differs")
else:
    OUTPUT.write_text(body)
print(f"{mapped} Hebrew anchors carry verified English addresses; {sum(len(b['unavailable']) for b in out.values())} are explicitly unavailable.")
