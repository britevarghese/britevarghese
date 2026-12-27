#!/usr/bin/env python3
# Kerala's buses, from the map: every real bus stop and bus station (OpenStreetMap), and lines between them. No open timetable of Kerala's buses is known, nor are most of its routes mapped,
# so the lines are worked out: from each station to the places that draw people most for the time it takes to get there (their size over the time squared), one way out in each direction, by the quickest
# main roads; then local ones out to the last stops nothing passes yet. Which stops a line has is where it goes past; how often it runs (its weight) comes from the size of what it joins.
#
#   pip install osmium numpy scipy
#   python3 tools/kerala/build_buses.py [kerala.osm.pbf]          (the same file as build_tiles.py's)     -> public/assets/world/kerala/buses.json
#
# Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, sys, time
import numpy as np, osmium
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala/buses.json')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0
def en(lon, lat): return ((lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
KMH = dict(motorway=45, trunk=38, primary=34, secondary=30, tertiary=25, unclassified=18)   # with traffic, without the stops
SIZE = dict(city=26, town=9, suburb=5, quarter=3, neighbourhood=1.2, village=2.2, hamlet=0.5)

class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.stops = []; s.stations = []; s.places = []; s.ways = []; s.at = {}
    def node(s, n):
        t = n.tags
        if not t: return
        name, ml = t.get('name:en') or t.get('name') or '', t.get('name:ml') or ''
        if t.get('highway') == 'bus_stop' or (t.get('public_transport') == 'platform' and t.get('bus') == 'yes'): s.stops.append((*en(n.location.lon, n.location.lat), name, ml))
        if t.get('amenity') == 'bus_station': s.stations.append((*en(n.location.lon, n.location.lat), name, ml))
        if t.get('place') in SIZE: s.places.append((*en(n.location.lon, n.location.lat), name, ml, SIZE[t['place']]))
    def way(s, w):
        t = w.tags
        if t.get('amenity') == 'bus_station':
            P = [en(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if P: s.stations.append((sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P), t.get('name:en') or t.get('name') or '', t.get('name:ml') or ''))
        h = (t.get('highway') or '').replace('_link', '')
        if h not in KMH or t.get('access') in ('private', 'no'): return
        ids = []
        for n in w.nodes:
            if n.location.valid(): s.at[n.ref] = en(n.lon, n.lat); ids.append(n.ref)
        one = 1 if t.get('oneway') in ('yes', '1', 'true') or t.get('junction') == 'roundabout' else -1 if t.get('oneway') == '-1' else 0
        if len(ids) > 1: s.ways.append((ids, KMH[h], one))

t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)
R = Read(); R.apply_file(PBF, locations=True); say(len(R.stops), 'stops,', len(R.stations), 'stations,', len(R.places), 'places,', len(R.ways), 'roads')
latin = lambda q: q and all(ord(c) < 0x250 for c in q)
def clean(n):
    import re; n = re.sub(r'\s+', ' ', re.split(r'[;/]', n or '')[0]).strip(); n = re.sub(r'(?i)\b(private |ksrtc |municipal |new |old )?(bus ?-?(stop|stand|station|shelter|bay|depot)|stop)\d*\b', '', n).strip(' ,-.()'); n = re.sub(r'(?i)^(ksrtc|kerala state road transport.*|the)$', '', n); return (n[:1].upper() + n[1:])[:26] if latin(n) and len(n) > 2 else ''
# ---- the roads as a graph: its joints and ends, with what's between them kept for the line's shape
use = collections.Counter(); [use.update(set(w[0])) for w in R.ways]; ends = {i for w in R.ways for i in (w[0][0], w[0][-1])}; ix, xy = {}, []
def nd(i):
    if i not in ix: ix[i] = len(xy); xy.append(R.at[i])
    return ix[i]
I, J, T, shape = [], [], [], {}
for ids, v, one in R.ways:
    a = 0
    for k in range(1, len(ids)):
        far = k - a >= 12
        if k < len(ids) - 1 and use[ids[k]] < 2 and ids[k] not in ends and not far: continue
        P = [R.at[q] for q in ids[a:k + 1]]; L = sum(math.dist(P[q], P[q + 1]) for q in range(len(P) - 1)); u, w = nd(ids[a]), nd(ids[k]); a = k
        if u == w: continue
        t = max(0.3, L / (v / 3.6))
        for x, y, Q, ok in ((u, w, P, one >= 0), (w, u, P[::-1], one <= 0)):
            if ok and (shape.get((x, y), (1e18,))[0] > t): shape[(x, y)] = (t, Q)
for (x, y), (t, _) in shape.items(): I.append(x); J.append(y); T.append(t)
xy = np.array(xy); N = len(xy); G = csr_matrix((T, (I, J)), shape=(N, N)); tree = cKDTree(xy); say(N, 'joints,', len(T), 'pieces')
# (only what hangs together with the rest)
from scipy.sparse.csgraph import connected_components
_, lab = connected_components(G, directed=True, connection='strong'); big = np.argmax(np.bincount(lab)); good = np.where(lab == big)[0]; gt = cKDTree(xy[good]); say(len(good), 'of them in one piece')
# ---- where the buses start: the stations, those within 500 m of each other one; and towns without one
PL = np.array([(p[0], p[1]) for p in R.places]); PW = np.array([p[4] for p in R.places]); pt = cKDTree(PL)
S = []
for x, y, n, ml in sorted(R.stations, key=lambda q: -len(q[2])) + [(p[0], p[1], p[2], p[3]) for p in R.places if p[4] >= 9]:
    if any(abs(x - q['x']) < 700 and abs(y - q['y']) < 700 and math.hypot(x - q['x'], y - q['y']) < (700 if len(S) else 500) for q in S): continue
    d, k = gt.query((x, y))
    if d > 260: continue
    near = pt.query_ball_point((x, y), 3200); w = min(40, sum(PW[i] / (1 + (math.dist(PL[i], (x, y)) / 1500) ** 2) for i in near)); town = max(near, key=lambda i: PW[i] / (0.5 + math.dist(PL[i], (x, y)) / 1500), default=None)
    name = clean(R.places[town][2]) if town is not None else clean(n); ml2 = R.places[town][3] if town is not None else ml
    if not latin(name): name = clean(n)
    if not name: continue
    # (two stands of one town: one, if they're near; else the smaller goes by its own name)
    same = [q for q in S if q['n'] == name[:26] and math.hypot(x - q['x'], y - q['y']) < 9000]
    if any(math.hypot(x - q['x'], y - q['y']) < 1300 for q in same): continue
    if same:
        name, ml2 = clean(n), ml
        if not name or any(q['n'] == name[:26] for q in S if math.hypot(x - q['x'], y - q['y']) < 9000): continue
    S.append(dict(x=x, y=y, n=name[:26], ml=ml2, w=w, k=int(good[k])))
say(len(S), 'places the buses start from; the biggest:', ', '.join(f"{q['n']} {q['w']:.0f}" for q in sorted(S, key=lambda q: -q['w'])[:10]))
kn = np.array([q['k'] for q in S]); W = np.array([q['w'] for q in S]); SX = np.array([(q['x'], q['y']) for q in S])
def way(pred, src, dst):
    P, v = [dst], dst
    while v != src:
        v = pred[v]
        if v < 0: return None
        P.append(v)
    return P[::-1]
lines, have, want = [], set(), collections.defaultdict(list); most = 100 * 60
for a in range(len(S)):
    D, pred = dijkstra(G, indices=int(kn[a]), return_predecessors=True, limit=most); t = D[kn]; ok = np.where((t > 6 * 60) & (t < most))[0]
    if not len(ok): continue
    g = W[a] * W[ok] / (t[ok] / 60 + 7) ** 1.9; b = np.degrees(np.arctan2(SX[ok, 0] - SX[a, 0], SX[ok, 1] - SX[a, 1])) // 45; pick, n = [], int(min(8, 2 + W[a] / 6)); seen = collections.Counter()
    for i in np.argsort(-g):
        if seen[b[i]] >= (2 if W[a] > 18 else 1): continue
        seen[b[i]] += 1; pick.append(i)
        if len(pick) >= n: break
    for i in pick:
        q = int(ok[i]); key = (min(a, q), max(a, q))
        if key in have: continue
        P = way(pred, int(kn[a]), int(kn[q]))
        if P: have.add(key); lines.append(dict(a=S[a]['n'], b=S[q]['n'], am=S[a]['ml'], bm=S[q]['ml'], P=P, g=float(g[i])))
    if a % 100 == 0: say(a, 'of', len(S), '-', len(lines), 'lines')
def pts(P):
    out = []
    for u, v in zip(P, P[1:]): Q = shape[(u, v)][1]; out += Q if not out else Q[1:]
    return out
def simple(P, e=4.0):   # (Douglas-Peucker)
    if len(P) < 3: return P
    P = np.asarray(P); keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        d = P[b] - P[a]; L = np.hypot(*d) or 1; q = np.abs((P[a + 1:b, 0] - P[a, 0]) * d[1] - (P[a + 1:b, 1] - P[a, 1]) * d[0]) / L; i = int(np.argmax(q))
        if q[i] > e: i += a + 1; keep[i] = True; st += [(a, i), (i, b)]
    return P[keep]
# ---- which stops each goes past
st = [(x, y, clean(n), ml) for x, y, n, ml in R.stops]; SP = np.array([(q[0], q[1]) for q in st]); stree = cKDTree(SP); covered = np.zeros(len(st), bool)
def along(P):
    P = np.asarray(P); seg = np.hypot(*(P[1:] - P[:-1]).T); s = np.concatenate([[0], np.cumsum(seg)]); near = set(); step = np.concatenate([np.linspace(P[i], P[i + 1], max(2, int(seg[i] // 60) + 2))[:-1] for i in range(len(seg))])
    for L in stree.query_ball_point(step, 80): near.update(L)
    out = []
    for j in near:
        q = SP[j]; d = P[1:] - P[:-1]; l2 = np.maximum(1e-6, (d ** 2).sum(1)); t = np.clip(((q - P[:-1]) * d).sum(1) / l2, 0, 1); c = P[:-1] + d * t[:, None]; e = np.hypot(*(q - c).T); i = int(np.argmin(e))
        if e[i] < 32: out.append((float(s[i] + seg[i] * t[i]), j))
    out.sort(); keep = []
    # (the same place on the other side of the road, or mapped twice: one stop)
    for q in out:
        if keep and q[0] - keep[-1][0] < 140: continue
        keep.append(q)
    return keep, float(s[-1]), {j for _, j in out}
for L in lines: L['pts'] = pts(L['P']); L['st'], L['len'], c = along(L['pts']); covered[list(c)] = True
say(len(lines), 'lines between places;', int(covered.sum()), 'of', len(st), 'stops on one')
# ---- local lines, out to where nothing goes yet: from the nearest place, to the furthest such stop first
Dm, pr, src = dijkstra(G, indices=kn, return_predecessors=True, min_only=True, limit=45 * 60); d, k = gt.query(SP); node = good[k]; order = [j for j in np.argsort(-Dm[node]) if d[j] < 60 and np.isfinite(Dm[node[j]])]; local = 0; index = {int(v): i for i, v in enumerate(kn)}
for j in order:
    if covered[j] or local >= 2600: continue
    P = way(pr, int(src[node[j]]), int(node[j]))
    if not P or len(P) < 2: continue
    a = S[index[int(src[node[j]])]]; q = pts(P); s2, ln, c = along(q)
    fresh = sum(not covered[i] for i in c)
    if ln < 1500 or fresh < 1: continue
    covered[list(c)] = True; covered[j] = True; local += 1; near = pt.query((st[j][0], st[j][1]))[1]; nm = st[j][2] or (R.places[near][2] if latin(R.places[near][2]) else ''); lines.append(dict(a=a['n'], b=nm or 'Local', am=a['ml'], bm=st[j][3] or R.places[near][3], pts=q, st=s2, len=ln, g=0.02 + 0.012 * fresh * a['w'] / 6, local=1))
say(local, 'local lines more;', int(covered.sum()), 'stops on a line')
# ---- out: x = -E, z = N, whole metres, each point from the one before
used = sorted({j for L in lines for _, j in L['st']}); at = {j: i for i, j in enumerate(used)}; out = dict(v=1, stops=[], lines=[])
for j in range(len(st)): pass
for j in used: x, y, n, ml = st[j]; out['stops'].append([round(-x), round(y), n, ml if ml != n else ''])
for L in lines:
    P = simple(L['pts']); q, px, pz = [], 0, 0
    for x, y in P: X, Z = round(-x), round(y); q += [X - px, Z - pz]; px, pz = X, Z
    out['lines'].append([L['a'], L['b'], L['am'], L['bm'], round(min(99, L['g'] * 10), 2), 1 if L.get('local') else 0, q, [v for s, j in L['st'] for v in (at[j], round(s))], round(L['len'])])
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':')); say('written:', OUT, os.path.getsize(OUT) // 1024, 'KB')
for n in ('Kannur', 'Thalassery', 'Peravoor', 'Iritty'): print(n + ':', '; '.join(f"{L['b'] if L['a'] == n else L['a']} ({L['len'] / 1000:.0f} km, {len(L['st'])} stops)" for L in lines if n in (L['a'], L['b']))[:420])
