"""AUS-280: build same-origin shade tiles and zoom-tiered physical label anchors.

Usage: PYTHONPATH=<shapely> python scripts/build-map-regional-physical.py <source dir> <asset dir> <names json>.
Sources: Natural Earth SR_LR.zip (public domain), and pinned Natural Earth 10m vector files.
No network at runtime; see data/research/NOTICE.md. Coordinates are modern, not ancient boundaries.
"""
import hashlib
import io
import json
import math
import sys
import zipfile
from pathlib import Path
from PIL import Image
import numpy as np
from shapely.geometry import box, shape
from shapely import make_valid

PIN = "ca96624a56bd078437bca8184e78163e5039ad19"
BOUNDS = [-15, 5, 90, 60]
FILES = {
 "ne_10m_geography_marine_polys": "53f865e8ffa966cdd402145c82c5cd14ee7ce974cd0eb9a3f59f03a4cfd2d66c",
 "ne_10m_geography_regions_elevation_points": "f98a16867867146ec4146d6d4b18c823eeedb2825947de666116cf9a4e3f43cb",
 "ne_10m_geography_regions_polys": "b7b26e50ea917d3696aec87f932def2bf5f890f5770e441d59c162c6f4c92a77",
 "ne_10m_lakes": "2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9",
 "ne_10m_rivers_lake_centerlines": "bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a",
}
RASTER_SHA = "e3aa47b13aff26e1b4b3792a94100d8667d3147046aeac7840be00a15f839d18"
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def shade(source, out):
    assert sha(source/"relief.zip") == RASTER_SHA
    # Exact WGS84 grid in the included TFW, 45 pixels/degree.
    with zipfile.ZipFile(source/"relief.zip") as archive:
        im = Image.open(io.BytesIO(archive.read("SR_LR.tif")))
        assert im.size == (16200,8100) and im.mode == "L"
        west,south,east,north = BOUNDS
        crop = im.crop(((west+180)*45,(90-north)*45,(east+180)*45,(90-south)*45))
    # Ocean and the neutral reference tone are 206; the transparent relief-only
    # contrast preserves the base map water, lakes, colors and all vector pins.
    tile=480
    levels={}
    for level,factor in enumerate((1, 4)):
        pic=crop.resize((crop.width//factor,crop.height//factor),Image.Resampling.LANCZOS)
        intensity=np.asarray(pic,dtype=np.int16)-206
        alpha=(np.clip(np.maximum(-intensity,0)*2.8,0,192)//12*12).astype(np.uint8)
        tone=np.zeros_like(alpha)
        img=Image.fromarray(np.stack((tone,tone,tone,alpha),axis=-1),"RGBA")
        files=[]
        (out/str(level)).mkdir(parents=True,exist_ok=True)
        for row,y in enumerate(range(0,pic.height,tile)):
            for col,x in enumerate(range(0,pic.width,tile)):
                part=img.crop((x,y,min(x+tile,pic.width),min(y+tile,pic.height)))
                if part.getchannel("A").getextrema()[1] <= 4: continue
                key=f"{col}-{row}"
                part.save(out/str(level)/(key+".webp"),"WEBP",quality=50,alpha_quality=35,method=6)
                files.append(key)
        levels[str(level)]={"width":pic.width,"height":pic.height,"tiles":files}
    manifest={"bounds":BOUNDS,"tile":tile,"levels":levels,"rivers":[],"source":{"raster":RASTER_SHA}}
    (out/"terrain.json").write_text(json.dumps(manifest,separators=(",",":"))+"\n")

def name_data(source,destination):
    region=box(*BOUNDS)
    names={}
    for filename,digest in FILES.items():
        path=source/(filename+".json"); assert sha(path)==digest
        for i,feature in enumerate(json.loads(path.read_text())["features"]):
            p={k.lower():v for k,v in feature["properties"].items()}
            name=p.get("name_en") or p.get("name")
            if not name or not feature.get("geometry"): continue
            if name.isupper(): name=name.title()
            name=name.strip()
            # Natural Earth source polygon is APPENNINI (Q377264); its English
            # localized name points only to the Ligurian subgroup. Use the
            # conventional English rendering of that same source feature.
            if p.get("ne_id")==1159103939:name="Apennines"
            if name=="Taurus mountains":name="Taurus Mountains"
            rank=int(p.get("scalerank") or 0)
            cls=str(p.get("featurecla","")).lower()
            geom=make_valid(shape(feature["geometry"]))
            if geom.is_empty: continue
            if "marine" in filename:
                if cls not in {"ocean","sea","gulf","bay","strait","channel"}: continue
                kind="water"; minimum=[3,4,5,6,8,12,18,25,40,55][min(rank,9)]
                maximum=18 if cls=="ocean" else None
                # Major marine names worldwide; denser names within the atlas region.
                if rank>2: geom=geom.intersection(region)
                if geom.is_empty or rank>8: continue
            elif "rivers" in filename:
                if cls!="river" or rank>7: continue
                # The same main river has separately named, contiguous pieces
                # in different countries. Combine the verified language aliases.
                name={"Al Furat":"Euphrates","Firat":"Euphrates","Dicle":"Tigris"}.get(name,name)
                kind="water";minimum=max(6,rank*2+2);maximum=None
                if any(word in name for word in ("Canal"," Branch","Delta")):minimum=max(25,minimum)
                geom=geom.intersection(region)
            elif "lakes" in filename:
                if cls not in {"lake","alkaline lake"} or rank>8: continue
                kind="water";minimum=max(8,rank*4);maximum=None
                geom=geom.intersection(region)
            elif "elevation" in filename:
                if cls!="mountain" or rank>8: continue
                kind="peak";minimum=max(14,rank*4);maximum=None
                geom=geom.intersection(region)
            else:
                if cls not in {"range/mtn","valley","gorge","foothills","plateau"} or rank>8: continue
                kind="range";minimum=max(4,rank*2-2);maximum=None
                geom=geom.intersection(region)
            if geom.is_empty: continue
            anchors=[]
            def add(g):
                if g.is_empty: return
                if g.geom_type=="Point": point=g
                elif "LineString" in g.geom_type: point=g.interpolate(.5,normalized=True)
                else: point=g.representative_point()
                at=[round(point.x,4),round(point.y,4)]
                if -180<=at[0]<=180 and -90<=at[1]<=90 and at not in anchors: anchors.append(at)
            if geom.geom_type=="Point":add(geom)
            else:
                # Real in-feature candidates, aligned to a coarse grid; choose
                # an on-screen candidate, not an arbitrary centroid outside a sea.
                add(geom)
                x0,y0,x1,y1=geom.bounds
                step=20 if cls=="ocean" else (5 if max(x1-x0,y1-y0)>8 else 2)
                for x in range(math.floor(x0/step)*step,math.ceil(x1/step)*step,step):
                    for y in range(math.floor(y0/step)*step,math.ceil(y1/step)*step,step):
                        cut=geom.intersection(box(x,y,x+step,y+step))
                        if not cut.is_empty and (cut.area>0 or cut.length>0):add(cut)
            if not anchors:continue
            key=(name.casefold(),kind)
            if key not in names:
                names[key]={"name":name,"kind":kind,"from":minimum,"rank":rank,"anchors":[],
                            "source":filename,"sourceIds":[]}
                if maximum:names[key]["to"]=maximum
            rec=names[key]
            rec["sourceIds"].append(p.get("ne_id") or f"row:{i}")
            rec["from"]=min(rec["from"],minimum)
            rec["rank"]=min(rec["rank"],rank)
            for at in anchors:
                if at not in rec["anchors"]:rec["anchors"].append(at)
    entries=sorted(names.values(),key=lambda x:(x["rank"],x["name"],x["kind"]))
    destination.write_text(json.dumps({"version":PIN,"sourceHashes":FILES,"entries":entries},ensure_ascii=False,separators=(",",":"))+"\n")

if __name__=="__main__":
    source,out,names=map(Path,sys.argv[1:])
    assert not out.exists()
    shade(source,out)
    name_data(source,names)
