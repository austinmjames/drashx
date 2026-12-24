"""Build a simplified world outline from exact public-domain Natural Earth 1:110m files (#492).
No networking. Modern physical geography only. Kept apart from map-land.json because that
file's hash is part of the published research catalog version.
Run: python3 -I scripts/import-world-map.py ne_110m_land.geojson ne_110m_lakes.geojson
"""
from pathlib import Path
import hashlib, json, math, sys
REVISION='ca96624a56bd078437bca8184e78163e5039ad19'
LAND_SHA='9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9'
LAKE_SHA='eb02ecc86c82004fccbf979058bfabbbd6c2d07968c7844d38eb1c9152d2ffc9'
WIDTH=800
# Equirectangular with a 33 degree standard parallel, so the Levant keeps its shape when zoomed in.
HEIGHT=round(WIDTH*180/(360*math.cos(math.radians(33))),3)

def source(path,sha):
    raw=Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=sha: raise ValueError('Source hash mismatch')
    return json.loads(raw)

def paths(geo):
    out=[]
    for feature in geo['features']:
        g=feature['geometry']
        polygons=[g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else None
        if polygons is None: raise ValueError('Unexpected geometry')
        for rings in polygons:
            parts=[]
            for ring in rings:
                xy=[]
                for lon,lat in ring:
                    p=(round((lon+180)/360*WIDTH,2),round((90-lat)/180*HEIGHT,2))
                    if not xy or p!=xy[-1]: xy.append(p)
                if len(set(xy))>=3: parts.append('M'+'L'.join(f'{x:g},{y:g}' for x,y in xy)+'Z')
            if parts: out.append(''.join(parts))
    return out

def main():
    land,lakes=source(sys.argv[1],LAND_SHA),source(sys.argv[2],LAKE_SHA)
    world=dict(id='world',label='World',bounds=[-180,-90,180,90],width=WIDTH,height=HEIGHT,paths=paths(land),lakes=paths(lakes),rivers=[],waterNames=[])
    out=dict(schemaVersion=1,revision=REVISION,sourceSha256=LAND_SHA,lakesSha256=LAKE_SHA,world=world)
    target=Path(__file__).resolve().parents[1]/'data/research/map-world.json'
    target.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print('Derived',target,target.stat().st_size,'bytes',len(world['paths']))
if __name__=='__main__': main()
