#!/usr/bin/env python3
# Where people go down to the river: a landing (kadavu) wherever a lane or a path comes close to the bank of one of Kerala's rivers, away from the bridges, half a kilometre and more apart; by its own name where the
# map has one near.
#
#   python3 tools/kerala/build_ghats.py [kerala.osm.pbf]      -> public/assets/world/kerala/ghats.json      { t: { "tx,tz": [[x, z, yaw to the water, road x, road z, name]...] } }
#
# Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, sys, time
import numpy as np, osmium, shapely
from shapely import STRtree, LineString, Polygon, Point
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000; t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)
def xz(lon, lat): return (-(lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
WAYS = {'residential', 'unclassified', 'tertiary', 'service', 'track', 'path', 'footway', 'living_street', 'steps', 'pedestrian'}; wkb = osmium.geom.WKBFactory()
class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.R = []; s.B = []; s.W = []; s.N = []
    def node(s, n):
        nm = n.tags.get('name:en') or n.tags.get('name') if len(n.tags) else None
        if nm and 'kadav' in nm.lower(): s.N.append((xz(n.location.lon, n.location.lat), nm))
    def way(s, w):
        t = w.tags; h = t.get('highway')
        if h:
            P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if len(P) > 1: (s.B if t.get('bridge') not in (None, 'no') else s.R if h in WAYS else s.B if False else s.R).append(LineString(P)) if h in WAYS or t.get('bridge') not in (None, 'no') else None
    def area(s, a):
        t = a.tags
        if t.get('natural') == 'water' and t.get('water') in ('river', 'stream', None, 'lagoon') or t.get('waterway') == 'riverbank':
            try: g = shapely.from_wkb(bytes.fromhex(wkb.create_multipolygon(a)))
            except Exception: return
            if t.get('water') not in ('river', 'stream') and t.get('waterway') != 'riverbank': return
            for p in g.geoms:
                q = np.array(p.exterior.coords); s.W.append(Polygon([xz(*c[:2]) for c in q]))
R = Read(); R.apply_file(PBF, locations=True, idx='flex_mem'); say(len(R.R), 'lanes,', len(R.B), 'bridges,', len(R.W), 'river areas,', len(R.N), 'kadavu')
T, B, N = STRtree(R.R), STRtree(R.B), STRtree([Point(p) for p, _ in R.N]); W = STRtree(R.W); cand = []
for w in R.W:
    if w.area < 1500: continue
    L = LineString(w.exterior.coords); n = max(2, int(L.length / 45)); pts = shapely.line_interpolate_point(L, np.linspace(0, L.length, n, endpoint=False)); idx, d = T.query_nearest(pts, max_distance=38, return_distance=True, all_matches=False)
    for (i, j), q in zip(idx.T, d):
        if q < 7: continue
        p = pts[i]; r = R.R[j]; c = r.interpolate(r.project(p))
        if len(B.query(p, predicate='dwithin', distance=45)): continue
        dx, dz = p.x - c.x, p.y - c.y; l = math.hypot(dx, dz); ux, uz = dx / l, dz / l
        # the water goes on beyond it, a dozen metres at least, and there's none between the lane and the bank
        if not all(len(W.query(Point(p.x + ux * k, p.y + uz * k), predicate='intersects')) for k in (3, 9, 14)) or len(W.query(Point(p.x - ux * 4, p.y - uz * 4), predicate='intersects')): continue
        nm = N.query_nearest(p, max_distance=420, all_matches=False); cand.append((q - (30 if len(nm) else 0), p.x, p.y, math.atan2(ux, uz), c.x, c.y, R.N[nm[0]][1] if len(nm) else ''))
cand.sort(); say(len(cand), 'places'); grid = collections.defaultdict(list); out = collections.defaultdict(list); k = 0
for q, x, z, yaw, cx, cz, nm in cand:
    g = (int(x // 560), int(z // 560))
    if any(math.hypot(a - x, b - z) < 560 for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in grid[(g[0] + i, g[1] + j)]): continue
    grid[g].append((x, z)); out[f'{math.floor(-x / TILE)},{math.floor(z / TILE)}'].append([round(x, 1), round(z, 1), round(yaw, 3), round(cx, 1), round(cz, 1), nm]); k += 1
json.dump({'t': out}, open(os.path.join(OUT, 'ghats.json'), 'w'), ensure_ascii=False, separators=(',', ':')); say(k, 'landings,', sum(1 for L in out.values() for o in L if o[5]), 'with a name,', round(os.path.getsize(os.path.join(OUT, 'ghats.json')) / 1024), 'KB')
near = lambda X, Z, r: sorted((round(math.hypot(o[0] - X, o[1] - Z)), o[0], o[1], o[5]) for L in out.values() for o in L if math.hypot(o[0] - X, o[1] - Z) < r)[:6]
print('Peravoor', near(73750, 199400, 9000)); print('Kannur', near(98566, 209513, 12000)); print('Aluva', near(-8000, 13500, 6000))
