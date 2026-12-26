"""Builds the terrain pictures, rivers and physical names for the atlas (#716).

Usage: python3 scripts/build-map-terrain.py <folder of N29E034.hgt … N33E036.hgt> <new output folder>
Heights: NASA/USGS SRTM (public domain, measured in February 2000) with GMTED2010 behind it and ETOPO1 at sea, as 1 arc-second cells from the Terrain Tiles open data set,
https://elevation-tiles-prod.s3.amazonaws.com/skadi/N31/N31E035.hgt.gz and so on. Needs numpy, scipy and pillow.
Lakes and rivers come from the same heights: a lake is a level surface, and a river follows the ground downhill from a point on
its course. Nothing here is drawn by hand, and nothing claims to show ancient ground.
"""
import hashlib, heapq, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

WEST, EAST, SOUTH, NORTH = 34, 37, 29, 34
ROWS, COLS, TILE = 9000, 4530, 512  # 2 arc-seconds a row, about 62 m; columns share the atlas's own width-to-height ratio
CELL = 61.8

def cell(lat, lon):
    return int((NORTH - lat) / (NORTH - SOUTH) * ROWS), int((lon - WEST) / (EAST - WEST) * COLS)

def load(folder):
    whole = np.zeros((18001, 10801), np.int16); sums = {}
    for i, n in enumerate(range(33, 28, -1)):
        for j, e in enumerate(range(34, 37)):
            raw = (folder / f"N{n}E{e:03d}.hgt").read_bytes(); sums[f"N{n}E{e:03d}"] = hashlib.sha256(raw).hexdigest()
            whole[i*3600:i*3600+3601, j*3600:j*3600+3601] = np.frombuffer(raw, ">i2").reshape(3601, 3601)
    assert (whole != -32768).all(), "gaps in the measured heights"
    rows = whole[:-1, :-1].astype(np.float32).reshape(ROWS, 2, 5400, 2).mean((1, 3))
    at = (np.arange(COLS) + .5) * 5400 / COLS - .5
    return nd.map_coordinates(rows, np.meshgrid(np.arange(ROWS), at, indexing="ij"), order=1, mode="nearest").astype(np.float32), sums

def surface(mask, lat, lon):
    parts, _ = nd.label(mask); return parts == parts[cell(lat, lon)]

def waters(z):
    low, _ = nd.label(z <= 0); size = np.bincount(low.ravel())
    sea = np.isin(low, [i for i in np.unique(np.concatenate([low[:, 0], low[-1]])) if i and size[i] > 20000])
    dead = surface(z < -409.5, 31.5, 35.48)
    level = z < -208; level[cell(32.708, 35)[0]:] = False
    lakes = nd.binary_fill_holes(nd.binary_opening(dead | surface(level, 32.8, 35.6), iterations=2))
    return sea, dead, lakes

def picture(z, size, lift):
    gy, gx = np.gradient(nd.gaussian_filter(z, .6), size); gx *= lift; gy *= lift; norm = np.sqrt(1 + gx*gx + gy*gy); light = 0
    for turn, share in ((315, .55), (270, .2), (0, .15), (45, .1)):
        a = np.radians(turn); light = light + share * np.clip((-gx*np.sin(a) + gy*np.cos(a) + 1) / norm, 0, 1)
    height = [-430, 0, 300, 800, 1500, 2800]
    tone = np.stack([np.interp(z, height, v) for v in ([204, 219, 226, 230, 236, 250], [211, 222, 226, 227, 232, 249], [202, 213, 217, 217, 225, 247])], -1)
    k = np.where(light < 1, .35 + .65*light, 1 + .35*(light - 1))[..., None]
    return np.clip(tone * k, 0, 255).astype(np.uint8)

def tiles(z, open_water, out):
    have = {}
    for level, (f, lift) in enumerate(((1, 2.2), (2, 2.8), (4, 3.6), (8, 5))):
        rows, cols = ROWS // f, COLS // f
        small = z[:rows*f, :cols*f].reshape(rows, f, cols, f).mean((1, 3)); clear = open_water[:rows*f, :cols*f].reshape(rows, f, cols, f).mean((1, 3))
        image = np.dstack([picture(small, CELL * f, lift), (255 * (1 - clear)).astype(np.uint8)]); names = []
        (out / str(level)).mkdir(parents=True)
        for y in range(0, rows, TILE):
            for x in range(0, cols, TILE):
                part = image[y:y+TILE, x:x+TILE]
                if not part[..., 3].any(): continue
                Image.fromarray(part).save(out / str(level) / f"{x//TILE}-{y//TILE}.webp", "WEBP", quality=62, alpha_quality=80, method=6); names.append(f"{x//TILE}-{y//TILE}")
        have[level] = {"width": cols, "height": rows, "tiles": names}
    return have

# A point on each river to follow downhill. The course itself is measured.
RIVERS = {"Jordan": (33.25, 35.62), "Yarmuk": (32.74, 35.95), "Jabbok": (32.10, 36.08), "Arnon": (31.45, 35.85), "Zered": (30.95, 35.85),
          "Kishon": (32.55, 35.28), "Yarkon": (32.11, 34.93), "Litani": (33.80, 35.93)}

def rivers(z, sea, dead, lakes):
    low = z.reshape(ROWS//2, 2, COLS//2, 2).min((1, 3)); rows, cols = low.shape
    heights = low.ravel().tolist(); end = (sea | dead)[::2, ::2].copy(); end[[0, -1]] = True; end[:, [0, -1]] = True
    done = bytearray(end.ravel().astype(np.uint8).tobytes()); down = [-1] * (rows*cols); order = []
    heap = [(heights[i], i) for i in np.flatnonzero(end)]; heapq.heapify(heap)
    steps = (-1, 1, -cols, cols, -cols-1, -cols+1, cols-1, cols+1)
    while heap:  # fill hollows from the outlets inland, so every cell knows its way down
        h, i = heapq.heappop(heap); order.append(i); y, x = divmod(i, cols)
        if y in (0, rows-1) or x in (0, cols-1): near = [i+s for s in steps if 0 <= i+s < rows*cols and abs((i+s) % cols - x) <= 1]
        else: near = [i+s for s in steps]
        for j in near:
            if not done[j]: done[j] = 1; down[j] = i; heapq.heappush(heap, (max(heights[j], h + 1e-4), j))
    area = [1] * (rows*cols)
    for i in reversed(order):
        if down[i] >= 0: area[down[i]] += area[i]
    flow = np.array(area, np.float32).reshape(rows, cols); stop = end | lakes[::2, ::2]; seen = set(); found = []
    for name, (lat, lon) in RIVERS.items():
        y, x = (v // 2 for v in cell(lat, lon)); r = 22; box = flow[y-r:y+r, x-r:x+r]; a, b = divmod(int(box.argmax()), box.shape[1]); i = (y-r+a)*cols + x-r+b
        lines, line = [], []
        while i >= 0:
            y, x = divmod(i, cols)
            if stop[y, x]:
                if line: line.append((x+.5, y+.5)); lines.append(line); line = []
                if end[y, x]: break
            else: line.append((x+.5, y+.5))
            if i in seen: break
            seen.add(i); i = down[i]
        if line: lines.append(line)
        lines = [simplify(l, .7) for l in lines if len(l) > 8]
        found.append({"name": name, "lines": [[[round(WEST + x*2/COLS*(EAST-WEST), 4), round(NORTH - y*2/ROWS*(NORTH-SOUTH), 4)] for x, y in l] for l in lines]})
        print(name, [len(l) for l in lines])
    return found

def simplify(points, slack):
    keep = {0, len(points)-1}; todo = [(0, len(points)-1)]; p = np.array(points)
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        d = p[b] - p[a]; off = np.abs(d[0]*(p[a+1:b, 1]-p[a, 1]) - d[1]*(p[a+1:b, 0]-p[a, 0])) / (np.hypot(*d) or 1); k = int(off.argmax())
        if off[k] > slack: keep.add(a+1+k); todo += [(a, a+1+k), (a+1+k, b)]
    return [points[i] for i in sorted(keep)]

if __name__ == "__main__":
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    assert not out.exists(), "choose a new output folder"
    z, sums = load(source); sea, dead, lakes = waters(z)
    print("Dead Sea", round(float(dead.sum()) * CELL**2 / 1e6), "km²; both lakes", round(float(lakes.sum()) * CELL**2 / 1e6), "km²")
    levels = tiles(z, sea | lakes, out)
    (out / "terrain.json").write_text(json.dumps({"bounds": [WEST, SOUTH, EAST, NORTH], "tile": TILE, "levels": levels, "rivers": rivers(z, sea, dead, lakes), "source": sums}, separators=(",", ":")))
