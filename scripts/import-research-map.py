"""Build simplified regional land outlines from exact public-domain Natural Earth file.
No networking. Modern physical geography only; do not infer ancient borders.
"""
from pathlib import Path
import hashlib, json, math, sys
SOURCE_SHA='e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b'
REVISION='ca96624a56bd078437bca8184e78163e5039ad19'
LAKE_SHA='d350b75978b26fe839b797c2c529b2fb8f47fb3983c03f4964e36d5df9378a52'
RIVER_SHA='f286e0ce978fde999ca2d7a78c764be08542e19b63cded52b05c12d5173ccc51'
WATER_NAMES={'Dead Sea','Sea of Galilee','Jordan','Nile','Euphrates','Tigris'}
REGIONS=[('levant','Levant', [31.5,28.5,39,36.8]), ('near-east','Near East',[24,23,55,42]), ('mediterranean','Mediterranean',[-8,25,43,48])]

def clip(ring, axis, value, sign):
    if not ring: return []
    out=[]
    a=ring[-1]
    for b in ring:
        ai=(a[axis]-value)*sign>=0; bi=(b[axis]-value)*sign>=0
        if ai!=bi:
            t=(value-a[axis])/(b[axis]-a[axis]); v=[a[i]+t*(b[i]-a[i]) for i in range(2)]; v[axis]=value; out.append(v)
        if bi: out.append(b)
        a=b
    return out

def polygon_path(rings,bounds):
    left,bottom,right,top=bounds
    aspect=math.cos(math.radians((bottom+top)/2)); scale=800/((right-left)*aspect)
    parts=[]
    for ring in rings:
        for axis,value,sign in [(0,left,1),(0,right,-1),(1,bottom,1),(1,top,-1)]: ring=clip(ring,axis,value,sign)
        xy=[]
        for lon,lat in ring:
            p=(round((lon-left)*scale*aspect,1),round((top-lat)*scale,1))
            if not xy or p!=xy[-1]: xy.append(p)
        if len(set(xy))<3: continue
        parts.append('M'+'L'.join(f'{x:g},{y:g}' for x,y in xy)+'Z')
    return ''.join(parts)

def source(path,sha):
    raw=Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=sha: raise ValueError('Source hash mismatch')
    return json.loads(raw)

def xy(point,bounds):
    west,south,east,north=bounds
    scale=800/((east-west)*math.cos(math.radians((south+north)/2)))
    return (round((point[0]-west)/(east-west)*800,1),round((north-point[1])*scale,1))

def segment_clip(a,b,bounds):
    west,south,east,north=bounds; dx=b[0]-a[0];dy=b[1]-a[1];lo=0.;hi=1.
    for p,q in [(-dx,a[0]-west),(dx,east-a[0]),(-dy,a[1]-south),(dy,north-a[1])]:
        if p==0:
            if q<0:return None
        else:
            t=q/p
            if p<0:lo=max(lo,t)
            else:hi=min(hi,t)
            if lo>hi:return None
    return [[a[0]+t*dx,a[1]+t*dy] for t in (lo,hi)]

def river_path(line,bounds):
    parts=[];last=None
    for a,b in zip(line,line[1:]):
        segment=segment_clip(a,b,bounds)
        if segment is None:last=None;continue
        p,q=map(lambda v:xy(v,bounds),segment)
        if p==q:continue
        if p!=last:parts.append(f'M{p[0]:g},{p[1]:g}')
        parts.append(f'L{q[0]:g},{q[1]:g}');last=q
    return ''.join(parts)

def water_layers(lakes,rivers,bounds):
    lakepaths=[];riverpaths=[];names=set()
    for f in lakes['features']:
        g=f['geometry'];n=f['properties'].get('name');polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []
        for poly in polys:
            if path:=polygon_path(poly,bounds):
                lakepaths.append(path)
                if n in WATER_NAMES:names.add(n)
    for f in rivers['features']:
        g=f['geometry'];n=f['properties'].get('name');lines=[g['coordinates']] if g['type']=='LineString' else g['coordinates'] if g['type']=='MultiLineString' else []
        for line in lines:
            if path:=river_path(line,bounds):
                riverpaths.append(path)
                if n in WATER_NAMES:names.add(n)
    return lakepaths,riverpaths,sorted(names)

def main():
    geo=source(sys.argv[1],SOURCE_SHA);lakes=source(sys.argv[2],LAKE_SHA);rivers=source(sys.argv[3],RIVER_SHA);polys=[]
    for f in geo['features']:
        g=f['geometry']
        if g['type']=='Polygon': polys.append(g['coordinates'])
        elif g['type']=='MultiPolygon': polys.extend(g['coordinates'])
        else: raise ValueError('Unexpected geometry')
    regions=[]
    for id,label,bounds in REGIONS:
        left,bottom,right,top=bounds; height=round(800*(top-bottom)/((right-left)*math.cos(math.radians((bottom+top)/2))),3)
        paths=[p for poly in polys if (p:=polygon_path(poly,bounds))]
        lakepaths,riverpaths,waternames=water_layers(lakes,rivers,bounds)
        regions.append(dict(id=id,label=label,bounds=bounds,width=800,height=height,paths=paths,lakes=lakepaths,rivers=riverpaths,waterNames=waternames))
    out=dict(schemaVersion=1,revision=REVISION,sourceSha256=SOURCE_SHA,lakesSha256=LAKE_SHA,riversSha256=RIVER_SHA,regions=regions)
    target=Path(__file__).resolve().parents[1]/'data/research/map-land.json'
    target.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print('Derived',target, target.stat().st_size,'bytes',[(x['id'],len(x['paths'])) for x in regions])
if __name__=='__main__': main()
