#!/usr/bin/env python3
# Where Kerala takes the air: every park and garden on the map (OpenStreetMap) with its outline, its name and the paths in it; the beaches; the sites of the larger bus stations.
#
#   python3 tools/kerala/build_parks.py [kerala.osm.pbf]      (after build_tiles.py and build_grounds.py)      -> public/assets/world/kerala/parks.json
#
# { t: { "tx,tz": [[kind, name, [x, z, dx, dz, ...] outline, [[x, z, dx, dz, ...] paths], play, middle], ...] } }   kind: 0 park 1 beach 2 bus station 3 a statue or a memorial (its place, and [bust or not] for paths); decimetres, the first point as it is and each other from the one before;
# play: the children's corner [x, z, yaw, half length, half width, level] or 0; middle: the widest free place left [x, z, radius] or 0, metres;
# under the tile its middle is in (a beach longer than a tile: under every tile it touches).   Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, re, struct, sys, time
import osmium
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000
def xz(lon, lat): return (-(lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
tiles = {}
def ground(x, z):
    e, n = -x, z; k = (math.floor(e / TILE), math.floor(n / TILE))
    if k not in tiles:
        f = os.path.join(OUT, 't', f'{k[0]}_{k[1]}.bin'); g = None
        if os.path.exists(f):
            b = open(f, 'rb').read(8 + 20 + 33 * 33 * 2); o = 4
            for _ in range(3):
                while b[o] & 0x80: o += 1
                o += 1
            g = struct.unpack(f'<{33 * 33}h', b[o:o + 33 * 33 * 2])
        tiles[k] = g
    g = tiles[k]
    if g is None: return None
    u, v = (e - k[0] * TILE) / 62.5, (n - k[1] * TILE) / 62.5; i, j = min(31, int(u)), min(31, int(v)); u -= i; v -= j; at = lambda a, b: g[b * 33 + a] / 4
    return at(i, j) * (1 - u) * (1 - v) + at(i + 1, j) * u * (1 - v) + at(i, j + 1) * (1 - u) * v + at(i + 1, j + 1) * u * v
t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)
def area(P): return abs(sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P)))) / 2
def inside(R, x, z):
    c = False
    for i in range(len(R)):
        (a, b), (d, e) = R[i], R[i - 1]
        if (b > z) != (e > z) and x < (d - a) * (z - b) / (e - b) + a: c = not c
    return c
def thin(P, tol):
    # (Douglas and Peucker: points that say nothing left out)
    if len(P) < 3: return P
    (ax, az), (bx, bz) = P[0], P[-1]; l = math.hypot(bx - ax, bz - az); best = 0; at = 0
    for i in range(1, len(P) - 1):
        d = abs((bx - ax) * (P[i][1] - az) - (bz - az) * (P[i][0] - ax)) / l if l > 1e-6 else math.hypot(P[i][0] - ax, P[i][1] - az)
        if d > best: best, at = d, i
    return thin(P[:at + 1], tol)[:-1] + thin(P[at:], tol) if best > tol else [P[0], P[-1]]
def ring(P, tol):
    far = max(range(len(P)), key=lambda i: math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1])); return thin(P[:far + 1], tol)[:-1] + thin(P[far:] + P[:1], tol)[:-1]
def pack(P):
    o = []; px = pz = 0
    for x, z in P: X, Z = round(x * 10), round(z * 10); o += [X - px, Z - pz]; px, pz = X, Z
    return o
def seg(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; l = dx * dx + dz * dz or 1; u = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return math.hypot(a[0] + dx * u - p[0], a[1] + dz * u - p[1])
def widest(P, paths, away):
    # the place in it with most room round it: from its edge, its paths and what's there already
    x0, x1, z0, z1 = min(p[0] for p in P), max(p[0] for p in P), min(p[1] for p in P), max(p[1] for p in P); st = max(2.0, max(x1 - x0, z1 - z0) / 40); best = (0, 0, 0); E = [(P[i - 1], P[i], 0) for i in range(len(P))] + [(a, b, 1.6) for W in paths for a, b in zip(W, W[1:])]
    x = x0 + st / 2
    while x < x1:
        z = z0 + st / 2
        while z < z1:
            if inside(P, x, z):
                r = min(seg((x, z), a, b) - m for a, b, m in E); r = min([r] + [math.hypot(x - q[0], z - q[1]) - q[2] for q in away])
                if r > best[2]: best = (x, z, r)
            z += st
        x += st
    return best
G = json.load(open(os.path.join(OUT, 'grounds.json')))['t']
FAITH = re.compile(r"jesus|christ|cross|cruz|mary|mother|joseph|thomas|george|xavier|budd?ha|nandi|hanuman|kali\b|swam[iy]|guru|parasurama|gangadhar|piet|grotto|chavara|pushpam|\bst\b|\bst\.|temple|mermaid|jala|matsya|tiger|dinosaur|playground|canteen|mandapam|estate|junction|station|poeter|\bpark\b|square|shilpam|kunjum|tribal|kuravan|kurisadi|fr\.|pathiri|sushruta|colachel|dipin|piyatha|bosco|narayana statue|^statue$|\u0d1c\u0d32\u0d15|\u0d17\u0d41\u0d30\u0d41", re.I)
class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.A = []; s.W = []; s.S = []
    # statues, busts and memorials with a name
    def figure(s, t, P):
        a = t.get('artwork_type') or t.get('memorial') or ''; nm = (t.get('name:en') or t.get('name') or '').strip(); ml = (t.get('name:ml') or '').strip()
        if not nm and not ml: return
        if not (t.get('tourism') == 'artwork' and a in ('statue', 'sculpture', 'bust', '') or t.get('historic') in ('memorial', 'monument')): return
        if FAITH.search(nm + ' ' + ml): return   # (public men and women only: what's holy isn't for us to model)
        if t.get('building') or a in ('plaque', 'stone', 'war_memorial_hall', 'mural', 'graffiti', 'painting'): return
        said = re.search(r'statue|prathima|\u0d2a\u0d4d\u0d30\u0d24\u0d3f\u0d2e|bust', (nm + ' ' + ml).lower())
        s.S.append((P, ml, nm, 2 if a == 'bust' else 1 if a == 'statue' or said else 0))
    def node(s, n):
        if len(n.tags) and n.location.valid(): s.figure(n.tags, xz(n.location.lon, n.location.lat))
    def way(s, w):
        t = w.tags; k = None
        if t.get('historic') in ('memorial', 'monument') or t.get('tourism') == 'artwork':
            P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if P: s.figure(t, (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)))
        if t.get('leisure') in ('park', 'garden') and t.get('access') not in ('private', 'no'): k = 0
        elif t.get('natural') == 'beach': k = 1
        elif t.get('amenity') == 'bus_station' and 'building' not in t: k = 2
        elif t.get('highway') in ('footway', 'path', 'pedestrian', 'steps') and t.get('footway') not in ('sidewalk', 'crossing'):
            P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if len(P) > 1: s.W.append(P)
            return
        if k is None or not w.is_closed(): return
        P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()][:-1]
        if len(P) > 2: s.A.append((k, P, (t.get('name:ml') or '').strip(), (t.get('name:en') or t.get('name') or '').strip()))
R = Read(); R.apply_file(PBF, locations=True); say(len(R.A), 'outlines', len(R.W), 'paths')
grid = collections.defaultdict(list)
for P in R.W:
    for c in {(int(x // 200), int(z // 200)) for x, z in P}: grid[c].append(P)
out = collections.defaultdict(list); C = collections.Counter(); names = []
MIN = {0: 160, 1: 300, 2: 900}
for k, P, ml, en in sorted(R.A, key=lambda e: -area(e[1])):
    a = area(P)
    if a < MIN[k] or (k == 0 and a > 400000): C['left out %d' % k] += 1; continue
    x, z = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P); paths = []
    if k == 0:
        seen = set()
        for i in range(int(min(p[0] for p in P) // 200), int(max(p[0] for p in P) // 200) + 1):
            for j in range(int(min(p[1] for p in P) // 200), int(max(p[1] for p in P) // 200) + 1):
                for W in grid.get((i, j), []):
                    if id(W) in seen: continue
                    seen.add(id(W)); run = []
                    # (what of it is inside, metre by metre)
                    for (ax, az), (bx, bz) in zip(W, W[1:]):
                        n = max(1, int(math.hypot(bx - ax, bz - az)))
                        for q in range(n):
                            p = (ax + (bx - ax) * q / n, az + (bz - az) * q / n)
                            if inside(P, *p): run.append(p)
                            elif run:
                                if len(run) > 5: paths.append(thin(run, 0.4))
                                run = []
                    if len(run) > 5: paths.append(thin(run, 0.4))
    tol = 0.4 if a < 20000 else 1.0; nm = f'{ml}|{en}' if ml and en != ml else en or ml; e = [k, nm, pack(ring(P, tol)), [pack(p) for p in paths]]
    if k == 0:
        kid = bool(re.search(r'child|kid|kutt|\u0d15\u0d41\u0d1f\u0d4d\u0d1f\u0d3f|\u0d1a\u0d3f\u0d7d\u0d21\u0d4d\u0d30\u0d7b', nm, re.I)); L = G.get(f'{math.floor(-x / TILE)},{math.floor(z / TILE)}', []); there = [(g[1], g[2], math.hypot(g[4], g[5])) for g in L if inside(P, g[1], g[2])]; play = mid = 0; away = list(there)
        if a > 700 and not re.search(r'ground|stadium|maidan|turf', nm, re.I):
            if (kid or a > 2200) and not any(g[0] == 7 and inside(P, g[1], g[2]) for g in L):
                X, Z, r = widest(P, paths, away)
                if r > 6.6:
                    q = min(range(len(P)), key=lambda i: seg((X, Z), P[i - 1], P[i])); yaw = math.atan2(P[q][0] - P[q - 1][0], P[q][1] - P[q - 1][1]); hl, hw = min(10 if kid else 8, r * 0.76), min(8 if kid else 6, r * 0.62); y = ground(X, Z)
                    if y is not None: play = [round(X, 1), round(Z, 1), round(yaw, 3), round(hl, 1), round(hw, 1), round(y, 1)]; away.append((X, Z, math.hypot(hl, hw))); C['play'] += 1
            X, Z, r = widest(P, paths, away)
            if r > 4.4: mid = [round(X, 1), round(Z, 1), round(min(r, 14), 1)]; C['middle'] += 1
        e += [play, mid]
    if k == 1: keys = {(math.floor(-p[0] / TILE), math.floor(p[1] / TILE)) for p in P}
    else: keys = {(math.floor(-x / TILE), math.floor(z / TILE))}
    for q in keys: out[f'{q[0]},{q[1]}'].append(e)
    C[k] += 1; C['named %d' % k] += bool(nm); C['with paths'] += bool(paths)
put = []
for (x, z), ml, en, how in R.S:
    if any(math.hypot(x - a, z - b) < 12 for a, b in put): continue
    put.append((x, z)); out[f'{math.floor(-x / TILE)},{math.floor(z / TILE)}'].append([3, f'{ml}|{en}' if ml and en != ml else en or ml, pack([(x, z)]), how]); C['figures %d' % how] += 1
json.dump({'t': out}, open(os.path.join(OUT, 'parks.json'), 'w'), ensure_ascii=False, separators=(',', ':')); say(dict(C), os.path.getsize(os.path.join(OUT, 'parks.json')) // 1024, 'KB')
