#!/usr/bin/env python3
"""Reference-align Mishnah and identify Haggadah section source candidates.

The Haggadah DXT is a compact adaptation, not a one-to-one translation of
one liturgical recension. Do not turn its 26 divisions into invented verses.
"""
import argparse, gzip, hashlib, json
from pathlib import Path

ROMM="Mishnah, ed. Romm, Vilna 1913"
SOURCE="https://www.nli.org.il/he/books/NNL_ALEPH001741739"
SHA={"berakhot":"b49380a57d801260ba0cb220e81d248c101c2b4a3d71efd721c3d1eb74309334",
     "sanhedrin":"7227db4a5dc7a026225fe7c3582046f4647ec54b0b03280e14d0eb4f82dd472b",
     "haggadah":"105b7316aa27e67c6be48231d60462a565b6b64ed3c53570885fe803e7f085a0"}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("berakhot","sanhedrin","haggadah","review","output"):
        p.add_argument("--"+name,type=Path,required=True)
    a=p.parse_args()
    review=json.load(gzip.open(a.review,"rt"))
    assert review["collection"]=="rabbinic-judaism" and review["unitCount"]==154 and review["footnoteCount"]==175
    native={};mappings=[]
    def read(key):
        raw=getattr(a,key).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==SHA[key]
        d=json.loads(raw);assert d["license"]=="Public Domain" and d["language"]=="he"
        return d
    for name,expected in [("berakhot",[5,8,6,7,5,8,5,8,5]),("sanhedrin",[6,5,8,5,5,6,11,7,6,6,6])]:
        d=read(name)
        assert d["versionTitle"]==ROMM and d["versionSource"]==SOURCE
        assert [len(ch) for ch in d["text"]]==expected
        units={(u["chapter"],u["unitNumber"]):u for u in review["units"] if u["bookKey"]=="mishnah-"+name}
        assert set(units)=={(ch,n) for ch,items in enumerate(d["text"],1) for n in range(1,len(items)+1)}
        for ch,items in enumerate(d["text"],1):
            for n,body in enumerate(items,1):
                u=units[(ch,n)]
                id=f"mishnah-{name}:{ch}:{n}"
                assert body.strip()
                native[id]={"id":id,"language":"he","body":body,"source":SOURCE,"version":ROMM,"sourceSha256":SHA[name],"license":"Public Domain","sourceReference":f"{name.title()} {ch}:{n}"}
                mappings.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[id],"state":"reference-match-review","notes":len(u["footnotes"])})
    d=read("haggadah")
    assert d["versionTitle"]=="Pesach Haggadah"
    groups={}
    def walk(obj,path=()):
        if isinstance(obj,dict):
            for k,v in obj.items():walk(v,(*path,k))
        else:
            assert isinstance(obj,list)
            group="/".join(path); ids=[]
            for i,body in enumerate(obj,1):
                assert isinstance(body,str)
                id=f"haggadah:{group}:{i}"
                native[id]={"id":id,"language":"he-arc","body":body,"source":d["versionSource"],"version":d["versionTitle"],"sourceSha256":SHA["haggadah"],"license":"Public Domain","sourceReference":f"{group} {i}","sourceMarkupPreserved":True}
                ids.append(id)
            groups[group]=ids
    walk(d["text"])
    selections={
      1:["Kadesh"],2:["Urchatz"],3:["Karpas"],4:["Yachatz"],5:["Magid/Ha Lachma Anya"],
      6:["Magid/Four Questions"],7:["Magid/We Were Slaves in Egypt"],
      8:[("Magid/Story of the Five Rabbis",1,1)],9:[("Magid/Story of the Five Rabbis",2,2)],
      10:["Magid/The Four Sons"],11:[("Magid/In the Beginning Our Fathers Were Idol Worshipers",3,5)],
      12:[("Magid/First Fruits Declaration",1,10)],13:[("Magid/First Fruits Declaration",11,24)],
      14:["Magid/The Ten Plagues"],15:["Magid/Dayenu"],16:[("Magid/Rabban Gamliel's Three Things",1,6)],
      17:[("Magid/Rabban Gamliel's Three Things",7,7),"Magid/First Half of Hallel"],
      18:["Magid/Second Cup of Wine"],19:["Rachtzah","Motzi Matzah","Maror","Korech"],
      20:["Shulchan Orech","Tzafun"],21:["Barech/Birkat Hamazon","Barech/Third Cup of Wine","Barech/Pour Out Thy Wrath"],
      22:["Hallel/Second Half of Hallel","Hallel/Songs of Praise and Thanks","Hallel/Fourth Cup of Wine"],
      23:["Nirtzah/Chasal Siddur Pesach","Nirtzah/L'Shana HaBaa"],24:["Nirtzah/Adir Hu"],
      25:["Nirtzah/Echad Mi Yodea"],26:["Nirtzah/Chad Gadya"]
    }
    for u in review["units"]:
        if u["bookKey"]!="passover-haggadah":continue
        n=u["unitNumber"];candidates=[]
        for selection in selections[n]:
            if isinstance(selection,str):candidates+=groups[selection]
            else:
                key,start,end=selection
                assert 1<=start<=end<=len(groups[key])
                candidates+=groups[key][start-1:end]
        assert candidates and all(k in native for k in candidates)
        mappings.append({"sourceUnitKey":u["id"],"sourceRef":u["ref"],"nativeOsisIds":[],"candidateGroupIds":candidates,
                         "state":"liturgical-span-review","reviewIssue":"Abridged adaptation: compare exact wording, rites, and rubrics against named historical editions. Candidate spans are not approved verse anchors.","notes":len(u["footnotes"])})
    assert len(mappings)==154 and sum(m["notes"] for m in mappings)==175
    out={"state":"original-source-pilot","attribution":"Mishnah, Romm, Vilna 1913, Public Domain, Sefaria export; Pesach Haggadah public-domain Hebrew/Aramaic source as catalogued by Sefaria. Haggadah candidate spans require historical-rite review.",
         "sourceMapping":mappings,"witnessUnits":list(native.values())}
    a.output.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode(),mtime=0))
    print("128 Mishnah reference matches, 26 Haggadah section-span candidates; all 175 DXT notes tracked")
if __name__=="__main__":main()
