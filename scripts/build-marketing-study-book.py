#!/usr/bin/env python3
"""Reproduce the legacy Genesis sampler and hero/device assets.

The current Job sample is a different approved proof; verify its six published
images with scripts/verify-approved-job-sampler.py instead.
"""
import argparse
from pathlib import Path
import subprocess
import tempfile
from PIL import Image

p=argparse.ArgumentParser(description=__doc__)
for name in ("proof","desktop","hero","output"):
    p.add_argument("--"+name,type=Path,required=True)
a=p.parse_args()
base=a.output
legacy_pdf=base/"genesis-study-edition.pdf"
if a.proof.resolve()==legacy_pdf.resolve():
    raise ValueError("Keep the private proof outside the public sampler output directory")
(base/"pages").mkdir(parents=True,exist_ok=True)
selected = (6, 7, 56, 57, 136, 137)
for existing in (base/"pages").glob("*.webp"):
    if existing.stem.isnumeric() and int(existing.stem) not in selected:
        existing.unlink()
image=Image.open(a.hero).convert("RGB")
image.thumbnail((1440,960));image.save(base/"hero.webp",quality=87)
# Derive responsive assets from the exact published hero master, not a different crop.
with Image.open(base/"hero.webp") as master:
    for width in (480, 768, 1080):
        height = round(master.height * width / master.width)
        master.resize((width, height), Image.Resampling.LANCZOS).save(base/f"hero-{width}.webp", quality=85, method=6)
desktop=Image.open(a.desktop).convert("RGB")
if desktop.size!=(1280,3395):
    raise ValueError("Expected exact previously verified 1280px homepage proof")
desktop.crop((598,144,1179,527)).save(base/"collaboration.webp",quality=95)
desktop.crop((500,1047,688,1447)).save(base/"study-phone.webp",quality=95)
with tempfile.TemporaryDirectory() as tmp:
    for first in (6, 56, 136):
        subprocess.run(["pdftoppm","-f",str(first),"-l",str(first+1),"-r","100","-png",str(a.proof),str(Path(tmp)/"page")],check=True)
    files=sorted(Path(tmp).glob("page-*.png"))
    if sorted(int(x.stem.rsplit("-",1)[1]) for x in files)!=list(selected):
        raise ValueError(f"Expected the six sample interior pages, got {len(files)}")
    for source in files:
        n=int(source.stem.rsplit("-",1)[1])
        img=Image.open(source).convert("RGB")
        if img.size!=(700,1000):
            raise ValueError("Unexpected study edition trim")
        img.save(base/"pages"/f"{n:03}.webp",quality=87,method=4)
# The proof remains a private build input; the public sampler is images only.
legacy_pdf.unlink(missing_ok=True)
print("Generated six exact interior page previews and two screenshot crops. No public PDF.")
