"""Offline physical PDF verification. Run after verify-kdp-gutter-ink.ts.
Requires PyMuPDF, numpy and Poppler's pdffonts (local QA only).
"""
import pathlib, subprocess, sys
import fitz
import numpy as np
root = pathlib.Path(sys.argv[1])
for count, minimum in ((75,27),(151,36),(301,45),(501,54)):
    path = root / f"gutter-ink-{count}.pdf"
    doc = fitz.open(path)
    assert len(doc) == count
    margins = [float("inf")] * 4
    for index, page in enumerate(doc):
        assert tuple(page.rect) == (0,0,504,720)
        assert all(tuple(box) == (0,0,504,720) for box in (page.mediabox,page.cropbox,page.bleedbox,page.trimbox))
        content = page.get_text()
        assert f"KDPINK{index+1}." in content and "\ufffd" not in content
        assert any("\u0591" <= x <= "\u05c7" for x in content), "missing pointed Hebrew"
        assert any("\u1f00" <= x <= "\u1fff" for x in content), "missing polytonic Greek"
        pixels = page.get_pixmap(matrix=fitz.Matrix(2,2), colorspace=fitz.csGRAY, alpha=False)
        a = np.frombuffer(pixels.samples,dtype=np.uint8).reshape(pixels.height,pixels.width)
        yy, xx = np.where(a<220)
        assert len(xx)>0
        left, right = xx.min()/2,(pixels.width-1-xx.max())/2
        inside,outside = (left,right) if index%2==0 else (right,left)
        top,bottom=yy.min()/2,(pixels.height-1-yy.max())/2
        bounds=(inside,outside,top,bottom)
        assert inside>=minimum and min(outside,top,bottom)>=18,(count,index+1,bounds)
        margins=[min(a,b) for a,b in zip(margins,bounds)]
    fonts=subprocess.check_output(["pdffonts",str(path)],text=True).splitlines()[2:]
    assert fonts and all(row.split()[-5]=="yes" for row in fonts),fonts
    print(f"{count} pages: ink minimum inside/outside/top/bottom {margins}; all fonts embedded, boxes/markers/scripts PASS")
