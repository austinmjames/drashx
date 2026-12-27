#!/usr/bin/env python3
"""Match Nawawi 1–42 and Ibn Rajab supplement 43–50 to Arabic witnesses."""
import argparse,gzip,hashlib,json,re,urllib.parse
from pathlib import Path
from lxml import html

ORDINALS=("الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي عشر|الثاني عشر|الثالث عشر|الرابع عشر|الخامس عشر|السادس عشر|السابع عشر|الثامن عشر|التاسع عشر|العشرون|الحادي والعشرون|الثاني والعشرون|الثالث والعشرون|الرابع والعشرون|الخامس والعشرون|السادس والعشرون|السابع والعشرون|الثامن والعشرون|التاسع والعشرون|الثلاثون|الحادي والثلاثون|الثاني والثلاثون|الثالث والثلاثون|الرابع والثلاثون|الخامس والثلاثون|السادس والثلاثون|السابع والثلاثون|الثامن والثلاثون|التاسع والثلاثون|الأربعون|الحادي والأربعون|الثاني والأربعون|الثالث والأربعون|الرابع والأربعون|الخامس والأربعون|السادس والأربعون|السابع والأربعون|الثامن والأربعون|التاسع والأربعون|الخمسون").split("|")
REVISIONS=[278621,278647,278641,278657,278652,278626,304697,478406]
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--nawawi",type=Path,required=True)
    p.add_argument("--supplement",type=Path,required=True)
    p.add_argument("--review",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    raw=a.nawawi.read_bytes();sha=hashlib.sha256(raw).hexdigest()
    if sha!="2d30ba0926a3770be5a993dfd4db31e4ed28f5949d714d5a7d887dd614ca19b1":raise ValueError("Unexpected Nawawi witness")
    items=json.loads(raw)
    if len(items)!=42:raise ValueError("Expected 42 Nawawi hadith")
    originals={}
    for n,item in enumerate(items,1):
        heading,body=item["hadith"].split("\n",1)
        if heading.strip()!="الحديث "+ORDINALS[n-1]:raise ValueError(f"Incorrect heading at {n}")
        originals[n]={"text":body.strip(),"heading":heading,"source":"https://github.com/osamayy/40-hadith-nawawi-db/tree/8579d907cee1fcfba50aa3e44704a8d8a32a43cc","license":"Unlicense","sha256":sha}
    for n in range(43,51):
        raw=(a.supplement/f"ibn-rajab-{n}.html").read_bytes();doc=html.fromstring(raw)
        links=doc.xpath('//*[@id="t-permalink"]//a')
        rev=REVISIONS[n-43];heading="الحديث "+ORDINALS[n-1]
        if not links or int(urllib.parse.parse_qs(urllib.parse.urlparse(links[0].get("href")).query)["oldid"][0])!=rev:raise ValueError(f"Revision mismatch at {n}")
        title=urllib.parse.parse_qs(urllib.parse.urlparse(links[0].get("href")).query)["title"][0].replace("_"," ")
        if title!="جامع العلوم والحكم/"+heading:raise ValueError("Unexpected title")
        if not doc.xpath('//*[@id="footer-info-copyright"]//a[contains(@href,"creativecommons.org/licenses/by-sa/4.0")]'):raise ValueError("Missing licence")
        paragraphs=doc.xpath('//*[contains(@class,"mw-parser-output")]//p')
        text=paragraphs[0].text_content().strip()
        if not text.startswith("عن ") or not len(text)>70:raise ValueError("Malformed hadith paragraph")
        originals[n]={"text":text,"heading":heading,"source":"https://ar.wikisource.org"+links[0].get("href"),"license":"CC BY-SA 4.0","sha256":hashlib.sha256(raw).hexdigest()}
    d=json.load(gzip.open(a.review,"rt"))
    units={u["sourceMetadata"]["hadith"]:u for u in d["units"]}
    if list(originals)!=list(range(1,51)) or set(units)!=set(originals):raise ValueError("Hadith reference sets differ")
    out={"state":"original-source-pilot","language":"ar","direction":"rtl","attribution":"Al-Nawawi, Forty Hadith 1–42, Arabic source from osamayy/40-hadith-nawawi-db (Unlicense, no modern commentary imported). Ibn Rajab, Jami al-Ulum wa-l-Hikam, introductory hadith text for 43–50, Arabic Wikisource contributors (CC BY-SA 4.0, revision links per record).","unitCount":50,"verses":[],"sourceMapping":[]}
    for n,src in originals.items():
        u=units[n]; key=f"Nawawi.{1 if n<=42 else 2}.{n}"
        out["verses"].append({"osisId":key,"chapter":1 if n<=42 else 2,"number":n,"original":src["text"],"translation":u["body"],"omittedInBase":False,"witness":{k:v for k,v in src.items() if k!="text"}})
        mapping={"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[key],"state":"reference-match-review","notes":len(u["footnotes"])}
        if n==48:mapping["reviewIssue"]="Arabic witness narrator reads Abdullah ibn Umar; DXT reads Abdullah ibn Amr. Compare printed and other witnesses; no automatic correction."
        if n==50:mapping["reviewIssue"]="Arabic witness spells narrator Ibn Bashr, DXT Ibn Busr; verify witness variants before publication."
        out["sourceMapping"].append(mapping)
    out["footnoteCount"]=sum(x["notes"] for x in out["sourceMapping"])
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print("50 Arabic ordinal reference matches;",out["footnoteCount"],"DXT notes; two narrator-name differences flagged")
if __name__=="__main__":
    main()
