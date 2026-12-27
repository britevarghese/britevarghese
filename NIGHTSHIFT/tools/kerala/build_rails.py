#!/usr/bin/env python3
# Kerala's railways, from the map: every track (OpenStreetMap), the stations and their platforms, the lines trains run on - one way out and one back, on the left where there are two tracks, as the
# Southern Railway does - and the Kochi Metro. And how high the rails lie, worked out over the whole state at once: the survey's ground smoothed to what a train can climb, up over the roads the map
# says they cross on bridges, level with the track beside. (Tile by tile, a train 300 m long would have gone over the survey's bumps like a caterpillar.)
#
#   pip install osmium numpy scipy
#   python3 tools/kerala/build_rails.py [kerala.osm.pbf]      (after build_tiles.py: the ground is the tiles')      -> public/assets/world/kerala/rails.json
#
# Data (c) OpenStreetMap contributors, ODbL. Elevation: SRTM, public domain.
import collections, heapq, json, math, os, re, sys, time
import numpy as np, osmium
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000; GRID = 33
def en(lon, lat): return ((lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
ROADS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'road'}
t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)

class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.at = {}; s.rail = []; s.road = []; s.plat = []; s.st = []
    def node(s, n):
        t = n.tags
        if t.get('railway') in ('station', 'halt'): s.st.append((*en(n.location.lon, n.location.lat), dict(t)))
    def way(s, w):
        t = w.tags; k = t.get('railway')
        if k in ('station', 'halt') or (t.get('building') == 'train_station' and t.get('name')):   # (a station drawn as an outline)
            Q = [en(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if Q: s.st.append((sum(q[0] for q in Q) / len(Q), sum(q[1] for q in Q) / len(Q), dict(t)))
        if k in ('rail', 'subway', 'light_rail'):
            ids = [n.ref for n in w.nodes if n.location.valid()]
            for n in w.nodes:
                if n.location.valid(): s.at[n.ref] = en(n.lon, n.lat)
            if len(ids) > 1: s.rail.append((ids, dict(t)))
        elif k == 'platform' or (t.get('public_transport') == 'platform' and (t.get('train') == 'yes' or t.get('subway') == 'yes')):
            P = [en(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if len(P) > 1: s.plat.append((P, dict(t)))
        elif (t.get('highway') or '').replace('_link', '') in ROADS and t.get('tunnel') in (None, 'no'):
            s.road.append(([n.ref for n in w.nodes if n.location.valid()], [en(n.lon, n.lat) for n in w.nodes if n.location.valid()], t.get('bridge') not in (None, 'no'), t['highway']))
R = Read(); R.apply_file(PBF, locations=True); say(len(R.rail), 'rail ways,', len(R.st), 'stations,', len(R.plat), 'platforms,', len(R.road), 'roads')

# ---- the tracks: from joint to joint
METRO = lambda t: t.get('railway') in ('subway', 'light_rail')
def kind(t): return 2 if METRO(t) else 1 if t.get('service') in ('siding', 'yard', 'spur') else 3 if t.get('service') == 'crossover' else 0
def flags(t): return (1 if t.get('bridge') not in (None, 'no') else 0) | (2 if t.get('tunnel') not in (None, 'no') else 0)
use = collections.Counter(); ends = collections.Counter()
for ids, t in R.rail: use.update(ids); ends.update((ids[0], ids[-1]))
P = []   # [ids, kind, flags]
for ids, t in R.rail:
    a = 0
    for i in range(1, len(ids)):
        if i == len(ids) - 1 or use[ids[i]] > 1: P.append([ids[a:i + 1], kind(t), flags(t)]); a = i
joints = collections.defaultdict(list)
for i, (ids, k, f) in enumerate(P): joints[ids[0]].append(i); joints[ids[-1]].append(i)
gone = set()
for n in list(joints):   # (one that only goes on, the same: one track)
    L = joints[n]
    if len(L) != 2 or L[0] == L[1]: continue
    a, b = L
    if P[a][1:] != P[b][1:]: continue
    A, B = P[a][0], P[b][0]
    if A[-1] != n: A = A[::-1]
    if B[0] != n: B = B[::-1]
    if A[-1] != n or B[0] != n or A[0] == B[-1]: continue
    P[a][0] = A + B[1:]; gone.add(b); m = B[-1]; joints[m] = [a if q == b else q for q in joints[m]]; joints[n] = []
P = [p for i, p in enumerate(P) if i not in gone]; XY = [np.array([R.at[i] for i in p[0]]) for p in P]; say(len(P), 'tracks,', round(sum(np.hypot(*np.diff(x, axis=0).T).sum() for x in XY) / 1000), 'km')

# ---- how high they lie
tiles = {}
def grid(tx, tz):
    k = (tx, tz)
    if k not in tiles:
        f = os.path.join(OUT, 't', f'{tx}_{tz}.bin'); g = None
        if os.path.exists(f):
            b = open(f, 'rb').read(8 + 20 + GRID * GRID * 2); o = 4
            for _ in range(3):
                while b[o] & 0x80: o += 1
                o += 1
            g = np.frombuffer(b[o:o + GRID * GRID * 2], '<i2').reshape(GRID, GRID) / 4.0
        tiles[k] = g
    return tiles[k]
def ground(e, n):
    tx, tz = math.floor(e / TILE), math.floor(n / TILE); g = grid(tx, tz)
    if g is None: return None
    x, y = (e - tx * TILE) / 62.5, (n - tz * TILE) / 62.5; i, j = min(31, int(x)), min(31, int(y)); u, v = x - i, y - j
    return g[j, i] * (1 - u) * (1 - v) + g[j, i + 1] * u * (1 - v) + g[j + 1, i] * (1 - u) * v + g[j + 1, i + 1] * u * v
STEP = 20.0; pts, own, Z0, W, D, first = [], [], [], [], [], []   # samples: place, track, ground, how much it counts
node = {}
for i, (p, x) in enumerate(zip(P, XY)):
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(x, axis=0).T))]); L = s[-1]; n = max(2, int(math.ceil(L / STEP)) + 1); q = np.linspace(0, L, n); xs = np.stack([np.interp(q, s, x[:, 0]), np.interp(q, s, x[:, 1])], 1); idx = []
    for j in range(n):
        if j in (0, n - 1):
            nid = p[0][0 if j == 0 else -1]
            if nid in node: idx.append(node[nid]); continue
            node[nid] = len(pts)
        idx.append(len(pts)); g = ground(*xs[j]); out = g is None; pts.append(xs[j]); own.append(i)
        # (half a metre of bank at the least, and never under 2.4 m over the sea; over water and in a tunnel the ground doesn't count)
        # (the metro on its viaduct, over the streets)
        Z0.append(max(2.4, (g if g is not None else 5) + (10.6 if p[1] == 2 else 0.6))); W.append(1e-3 if out or (p[2] and p[1] != 2) else 0.4 if p[1] == 2 else 1.0)
    first.append((np.array(idx), q))
pts = np.array(pts); Z0 = np.array(Z0); W = np.array(W); own = np.array(own); say(len(pts), 'places along them')
# where roads go under and over them
T = cKDTree(pts[:, :2]); up = 0; level = 0; rn = {n for p in P for n in p[0]}; seen = 0
bridge = {i for i, p in enumerate(P) if p[2] & 1 and p[1] != 2}; want = {}
segs = collections.defaultdict(list)
for i, x in enumerate(XY):
    if P[i][1] == 2: continue
    for a in range(len(x) - 1):
        for c in {(math.floor((x[a][0] * (1 - u) + x[a + 1][0] * u) / 200), math.floor((x[a][1] * (1 - u) + x[a + 1][1] * u) / 200)) for u in np.linspace(0, 1, max(2, int(math.dist(x[a], x[a + 1]) / 100) + 2))}: segs[c].append((i, a))
def cross(a, b, c, d):
    o = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); d1, d2, d3, d4 = o(a, b, c), o(a, b, d), o(c, d, a), o(c, d, b)
    if d1 * d2 < 0 and d3 * d4 < 0: u = d1 / (d1 - d2); return (c[0] + (d[0] - c[0]) * u, c[1] + (d[1] - c[1]) * u)
X = []
for ids, Q, br, hw in R.road:
    for a in range(len(Q) - 1):
        cs = {(math.floor(Q[a][0] / 200), math.floor(Q[a][1] / 200)), (math.floor(Q[a + 1][0] / 200), math.floor(Q[a + 1][1] / 200))}; done = set()
        for c in cs:
            for i, k in segs.get(c, ()):
                if (i, k) in done: continue
                done.add((i, k)); at = cross(XY[i][k], XY[i][k + 1], Q[a], Q[a + 1])
                if at is None: continue
                if i in bridge: up += 1; X.append((at, 'under', hw))
                elif br: X.append((at, 'over', hw))
                else: level += 1; X.append((at, 'level', hw))
# (a road the map takes over the rails with neither a bridge nor a shared point: by a bridge of the railway's, under it; else on the level)
BP = [i for i, p in enumerate(P) if i in bridge]; bt = cKDTree(np.concatenate([XY[i] for i in BP])); X = [(at, 'under' if how == 'level' and bt.query(at)[0] < 70 else how, hw) for at, how, hw in X]
rat = {n: R.at[n] for p in P if p[1] != 2 for n in p[0]}
for ids, Q, br, hw in R.road:
    for n in ids:
        if n in rat: X.append((rat[n], 'level', hw))
say('crossings', collections.Counter(q[1] for q in X))
need = {}
for at, how, hw in X:
    if how == 'level':
        g = ground(*at)
        if g is not None:
            for j in T.query_ball_point(at, 14):
                if P[own[j]][1] != 2 and W[j] < 6: Z0[j] = max(1.6, g + 0.15); W[j] = 12.0
        continue
    g = ground(*at)
    if g is None: continue
    for j in T.query_ball_point(at, 24):
        if P[own[j]][1] == 2: continue
        if how == 'under': Z0[j] = max(Z0[j], g + 5.6); W[j] = 60.0; need[j] = max(need.get(j, -99), g + 5.0)
        else: Z0[j] = min(Z0[j], g + 0.2); W[j] = max(W[j], 3.0)
rows, cols, vals, rhs, m = [], [], [], [], 0
def eq(ix, co, b, w):
    global m
    w = math.sqrt(w); rows.extend([m] * len(ix)); cols.extend(ix); vals.extend(c * w for c in co); rhs.append(b * w); m += 1
for j in range(len(pts)): eq([j], [1], Z0[j], W[j])
LAM = 5200.0
def bend(a, b, c, w): eq([a, b, c], [1, -2, 1], 0, w)
at_end = collections.defaultdict(list)
for i, (idx, q) in enumerate(first):
    h = q[1] - q[0] if len(q) > 1 else STEP; k = (h / STEP) ** -3 if h > 1 else 1
    for a in range(1, len(idx) - 1): bend(idx[a - 1], idx[a], idx[a + 1], LAM * min(k, 30))
    at_end[idx[0]].append((idx[1], i)); at_end[idx[-1]].append((idx[-2], i))
for c, L in at_end.items():
    for a in range(len(L)):
        for b in range(a + 1, len(L)):
            u, v = pts[L[a][0]] - pts[c], pts[L[b][0]] - pts[c]; nu, nv = math.hypot(*u), math.hypot(*v)
            if nu and nv and (u @ v) / (nu * nv) < -0.9: eq([L[a][0], c, L[b][0]], [1 / nu, -1 / nu - 1 / nv, 1 / nv], 0, LAM * STEP * STEP * 0.7)
n2 = 0
for a, b in T.query_pairs(9.0):   # (tracks side by side lie level)
    if own[a] != own[b] and (P[own[a]][1] == 2) == (P[own[b]][1] == 2): eq([a, b], [1, -1], 0, 40); n2 += 1
A = coo_matrix((vals, (rows, cols)), shape=(m, len(pts))).tocsr(); b = np.array(rhs); z = spsolve((A.T @ A).tocsc(), A.T @ b)
# (held up over the roads beneath it, as hard as it takes)
pull = {}
for _ in range(5):
    low = [j for j, h in need.items() if z[j] < h]
    if not low: break
    for j in low: pull[j] = pull.get(j, 100.0) * 6
    J = np.array(list(pull)); w2 = np.array([pull[j] for j in J]); C = coo_matrix((w2, (J, J)), shape=(len(pts), len(pts))).tocsc(); rhs2 = A.T @ b; rhs2 = np.asarray(rhs2).copy(); np.add.at(rhs2, J, w2 * np.array([need[j] + 0.1 for j in J])); z = spsolve((A.T @ A).tocsc() + C, rhs2)
print('      still under 5 m over a road beneath:', sum(1 for j, h in need.items() if z[j] < h - 0.3), 'of', len(need)); say('heights solved,', n2, 'pairs side by side')
g_all = np.array([ground(*p) if ground(*p) is not None else np.nan for p in pts]); d = z - g_all; ok = ~np.isnan(d); print('      over the ground: median %.1f m, 5 %% under %.1f, 95 %% under %.1f' % (np.median(d[ok]), *np.percentile(d[ok], [5, 95])))
sl = []
for idx, q in first:
    if len(q) > 2: sl.extend(abs(np.diff(z[idx]) / np.diff(q)))
print('      slopes: median %.2f %%, 95 %% under %.2f %%, most %.1f %%' % tuple(100 * np.array([np.median(sl), np.percentile(sl, 95), max(sl)])))
print('      over 4 %%: %d of %d pieces' % (sum(1 for v in sl if v > 0.04), len(sl)))

# ---- the lines trains run on
LINES = [('Mangaluru - Thiruvananthapuram', 'Manjeshwar', ['Kannur', 'Kozhikode', 'Shoranur Junction', 'Thrissur', 'Ernakulam Town', 'Kottayam', 'Kayamkulam Junction', 'Kollam Junction'], 'Parassala'),
         ('Ernakulam - Alappuzha - Kayamkulam', 'Aluva', ['Ernakulam Junction', 'Alappuzha'], 'Kayamkulam Junction'), ('Shoranur - Palakkad', 'Shoranur Junction', ['Palakkad Junction'], 'Walayar'), ('Shoranur - Nilambur', 'Shoranur Junction', [], 'Nilambur Road'),
         ('Thrissur - Guruvayur', 'Thrissur', [], 'Guruvayur'), ('Kollam - Sengottai', 'Kollam Junction', ['Punalur'], 'Aryankavu'), ('Kochi Metro', 'Aluva', [], 'Thrippunithura Terminal')]
S = []
for x, y, t in R.st:
    nm = (t.get('name:en') or t.get('name') or '').replace(' Railway Station', '').replace(' railway station', '').strip()
    nm = re.sub(r'\s*[(].*', '', re.sub(r'(?i) (raiway|railway) station.*| - west entry', '', nm)).strip()
    if any(math.hypot(q['x'] - x, q['y'] - y) < 400 and q['metro'] == (t.get('station') in ('subway', 'light_rail') or t.get('subway') == 'yes') for q in S) or nm in ('Canara Bank',): continue
    if nm: S.append(dict(x=x, y=y, name=nm, ml=(t.get('name:ml') or '').replace(' റെയിൽവേ സ്റ്റേഷൻ', '').replace(' തീവണ്ടിനിലയം', ''), code=t.get('ref') or t.get('railway:ref') or '', hi=t.get('name:hi') or '', metro=t.get('station') in ('subway', 'light_rail') or t.get('subway') == 'yes', halt=t.get('railway') == 'halt'))
def find(name, metro):
    k = name.lower().split()[0]; L = [s for s in S if s['metro'] == metro and s['name'].lower().startswith(k)]
    full = [s for s in L if all(w in s['name'].lower() for w in name.lower().replace('junction', 'j').split())]; return (full or L or [None])[0]
E = collections.defaultdict(list)   # a joint -> (track, which way along it)
for i, p in enumerate(P): E[p[0][0]].append((i, 1)); E[p[0][-1]].append((i, -1))
LEN = [float(np.hypot(*np.diff(x, axis=0).T).sum()) for x in XY]
def head(i, d, out):   # the way it goes as it leaves its start / comes to its end
    x = XY[i] if d > 0 else XY[i][::-1]; k = 0 if out else len(x) - 1; s = 0; j = k
    while 0 <= j + (1 if out else -1) < len(x) and s < 25: j += 1 if out else -1; s = math.dist(x[k], x[j])
    v = (x[j] - x[k]) if out else (x[k] - x[j]); return v / (math.hypot(*v) or 1)
def near(s, metro):
    best = None
    for i, x in enumerate(XY):
        if (P[i][1] == 2) != metro or P[i][1] in (1, 3) or abs(x[:, 0] - s['x']).min() > 3000: continue
        q = off(i, s)
        if best is None or q < best[0]: best = (q, i)
    return best[1]
def off(i, s):   # how far a station is from a track
    a, v = XY[i][:-1], np.diff(XY[i], axis=0); u = np.clip((((s['x'], s['y']) - a) * v).sum(1) / np.maximum((v * v).sum(1), 1e-9), 0, 1); return np.hypot(*(a + v * u[:, None] - (s['x'], s['y'])).T).min()
def line(L): return np.concatenate([(XY[i] if d > 0 else XY[i][::-1])[(0 if k == 0 else 1):] for k, (i, d) in enumerate(L)])
routes = []
for name, a, via, b in LINES:
    metro = 'Metro' in name; A = [find(q, metro) for q in [a, *via, b]]; miss = [q for q, s in zip([a, *via, b], A) if s is None]
    if miss: say('?', name, 'no', miss, [s['name'] for s in S if s['name'].lower()[:4] == miss[0].lower()[:4]]); continue
    # (one search from end to end, by way of each in turn: station by station, it came in at one on a track that goes no further)
    at = [{i for i in range(len(P)) if (P[i][1] == 2) == metro and P[i][1] in (0, 2) and abs(XY[i][:, 0] - q['x']).min() < 2500 and off(i, q) < 90} for q in A]
    def run(at, first, used):
        H, D, prev, far = [], {}, {}, 0
        for d in (1, -1): D[(first, d, 1)] = 0; heapq.heappush(H, (0, (first, d, 1)))
        while H:
            c, u = heapq.heappop(H)
            if c > D[u]: continue
            i, d, k = u; far = max(far, k)
            while k < len(at) and i in at[k]: k += 1
            if k == len(at):
                L = [u]
                while u in prev: u = prev[u]; L.append(u)
                return [(i, d) for i, d, _ in L[::-1]], None
            n = P[i][0][-1 if d > 0 else 0]; h = head(i, d, False)
            for j, e in E[n]:
                if j == i or (P[j][1] == 2) != metro or h @ head(j, e, True) < 0.75: continue
                w = LEN[j] * {0: 1, 1: 4, 2: 1, 3: 2.5}[P[j][1]] * (2.2 if (j, -e) in used else 1); kk = (j, e, k)
                if c + w < D.get(kk, 1e18): D[kk] = c + w; prev[kk] = u; heapq.heappush(H, (c + w, kk))
        return None, A[min(far, len(A) - 1)]['name']
    F, e1 = run(at, near(A[0], metro), set()); B, e2 = run(at[::-1], near(A[-1], metro), set(F or []))
    if not F or not B: say('?', name, 'no way', e1, e2); continue
    # on the left, where there are two
    f, bk = line(F), line(B); K = cKDTree(bk); left = 0
    for q in range(5, len(f) - 5, 7):
        d, j = K.query(f[q])
        if 2.5 < d < 14: v = f[q + 1] - f[q - 1]; w = bk[j] - f[q]; left += 1 if v[0] * w[1] - v[1] * w[0] > 0 else -1
    if left > 0: F, B = [(i, -d) for i, d in B[::-1]], [(i, -d) for i, d in F[::-1]]   # (the other one lies to the left: change over)
    routes.append(dict(name=name, metro=metro, ways=[F, B])); say(name, [round(sum(LEN[i] for i, _ in L) / 1000) for L in (F, B)], 'km, the same track both ways for', round(100 * sum(LEN[i] for i, d in F if (i, -d) in set(B)) / sum(LEN[i] for i, _ in F)), '%')

# ---- which stations each has, and how far along
BIG = ['Kasaragod', 'Kanhangad', 'Payyanur', 'Kannur', 'Thalassery', 'Vatakara', 'Vadakara', 'Quilandi', 'Koyilandy', 'Kozhikode', 'Tirur', 'Kuttippuram', 'Shoranur', 'Ottappalam', 'Palakkad', 'Thrissur', 'Aluva', 'Ernakulam', 'Kottayam', 'Changanassery', 'Tiruvalla', 'Thiruvalla', 'Chengannur', 'Kayamkulam', 'Kollam', 'Varkala', 'Thiruvananthapuram', 'Alappuzha', 'Cherthala', 'Guruvayur', 'Punalur', 'Angamali', 'Angamaly', 'Nilambur']
# (names the map has in English only; and in Hindi, as on the boards: the two scripts are laid out alike, letter for letter)
ML = {'Thalassery': 'തലശ്ശേരി', 'Valapattanam': 'വളപട്ടണം', 'Kannur South': 'കണ്ണൂർ സൗത്ത്', 'Etakkot': 'എടക്കാട്', 'Dharmadam': 'ധർമ്മടം', 'Mahé': 'മാഹി', 'Chirakkal': 'ചിറക്കൽ', 'Pappinisseri': 'പാപ്പിനിശ്ശേരി', 'Kannapuram': 'കണ്ണപുരം', 'Payangadi': 'പഴയങ്ങാടി', 'Elimala': 'ഏഴിമല', 'Payyanur': 'പയ്യന്നൂർ',
      'Trikaripur': 'തൃക്കരിപ്പൂർ', 'Cheruvattur': 'ചെറുവത്തൂർ', 'Nileshwar': 'നീലേശ്വരം', 'Kanhangad': 'കാഞ്ഞങ്ങാട്', 'Kasaragod': 'കാസർകോട്', 'Kumbala': 'കുമ്പള', 'Vadakara': 'വടകര', 'Payyoli': 'പയ്യോളി', 'Quilandi': 'കൊയിലാണ്ടി', 'Ferok': 'ഫറോക്ക്', 'Parappanangadi': 'പരപ്പനങ്ങാടി', 'Tanur': 'താനൂർ', 'Tirur': 'തിരൂർ', 'Kuttippuram': 'കുറ്റിപ്പുറം',
      'Pattambi': 'പട്ടാമ്പി', 'Shoranur Junction': 'ഷൊർണൂർ ജംഗ്ഷൻ', 'Ottappalam': 'ഒറ്റപ്പാലം', 'Palakkad Junction': 'പാലക്കാട് ജംഗ്ഷൻ', 'Thrissur': 'തൃശൂർ', 'Irinjalakuda': 'ഇരിങ്ങാലക്കുട', 'Chalakudi': 'ചാലക്കുടി', 'Aluva': 'ആലുവ', 'Ernakulam Town': 'എറണാകുളം ടൗൺ', 'Ernakulam Junction': 'എറണാകുളം ജംഗ്ഷൻ', 'Kottayam': 'കോട്ടയം', 'Alappuzha': 'ആലപ്പുഴ',
      'Kayamkulam Junction': 'കായംകുളം ജംഗ്ഷൻ', 'Kollam Junction': 'കൊല്ലം ജംഗ്ഷൻ', 'Guruvayur': 'ഗുരുവായൂർ', 'Nilambur Road': 'നിലമ്പൂർ റോഡ്', 'Punalur': 'പുനലൂർ', 'Jagannath Temple Gate': 'ജഗന്നാഥ ടെമ്പിൾ ഗേറ്റ്'}
CHILLU = {'ൺ': 'ണ', 'ൻ': 'ന', 'ർ': 'ര', 'ൽ': 'ല', 'ൾ': 'ള', 'ൿ': 'ക', 'റ്റ': 'ട്ട', '\u200c': '', '\u200d': ''}
def hindi(q):
    for a, b in CHILLU.items(): q = q.replace(a, b)
    q = ''.join(chr(ord(c) - 0x400) if 0xd00 <= ord(c) <= 0xd7f else c for c in q); return re.sub('\u094d(?= |$)', '', q)
for s in S:
    s['ml'] = s['ml'] or ML.get(s['name'], ''); s['hi'] = s['hi'] if s['hi'] and all(ord(c) >= 0x900 or c in ' .-' for c in s['hi']) else hindi(s['ml'])
for s in S: s['big'] = 2 if any(s['name'].startswith(b) for b in BIG) and 'South' not in s['name'].replace('Ernakulam South', '') and not s['halt'] else 0 if s['halt'] else 1
for r in routes:
    r['stops'] = [[], []]
    for w in (0, 1):
        x = line(r['ways'][w]); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(x, axis=0).T))]); a, v = x[:-1], np.diff(x, axis=0); vv = np.maximum((v * v).sum(1), 1e-9); r.setdefault('len', []).append(float(s[-1]))
        for k, q in enumerate(S):
            if q['metro'] != r['metro']: continue
            u = np.clip((((q['x'], q['y']) - a) * v).sum(1) / vv, 0, 1); d = np.hypot(*(a + v * u[:, None] - (q['x'], q['y'])).T); j = int(d.argmin())
            if d[j] < 160: r['stops'][w].append((k, float(s[j] + u[j] * math.sqrt(vv[j]))))
        r['stops'][w].sort(key=lambda q: q[1])
    say(r['name'], len(r['stops'][0]), len(r['stops'][1]), 'stops:', ', '.join(S[k]['name'] for k, _ in r['stops'][0][:60]))

# ---- written out: the tracks thinned to a quarter of a metre across and an eighth up
def thin(X, Zt):
    keep = np.zeros(len(X), bool); keep[[0, -1]] = True; st = [(0, len(X) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        q = X[a:b + 1]; v = q[-1] - q[0]; l2 = v @ v or 1e-9; u = np.clip(((q - q[0]) @ v) / l2, 0, 1); d = np.hypot(*(q[0] + u[:, None] * v - q).T) / 0.25; dz = abs(Zt[a] + (Zt[b] - Zt[a]) * u - Zt[a:b + 1]) / 0.12; m_ = np.maximum(d, dz); k = int(m_.argmax())
        if m_[k] > 1: keep[a + k] = True; st += [(a, a + k), (a + k, b)]
    return np.nonzero(keep)[0]
tr = []
for i, (p, x) in enumerate(zip(P, XY)):
    idx, q = first[i]; s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(x, axis=0).T))]); al = np.unique(np.concatenate([s, q])); X = np.stack([np.interp(al, s, x[:, 0]), np.interp(al, s, x[:, 1])], 1); zz = np.interp(al, q, z[idx]); k = thin(X, zz)
    c = np.round(np.stack([-X[k, 0], X[k, 1]], 1) * 10).astype(int); h = np.round(zz[k] * 20).astype(int); c = np.concatenate([c[:1], np.diff(c, axis=0)]); h = np.concatenate([h[:1], np.diff(h)]); tr.append([p[1] | p[2] << 2, c.ravel().tolist(), h.tolist()])
pl = []
for q, t in R.plat:
    A_ = np.array(q); c = A_.mean(0); d = min((np.hypot(*(XY[i] - c).T).min(), i) for i in range(len(XY)))
    if d[0] < 400: pl.append([1 if t.get('subway') == 'yes' or P[d[1]][1] == 2 else 0, t.get('ref') or '', np.round(np.concatenate([[(-A_[0][0], A_[0][1])], np.diff(np.stack([-A_[:, 0], A_[:, 1]], 1), axis=0)]) * 10).astype(int).ravel().tolist()])
out = dict(v=1, stations=[[round(-s['x'], 1), round(s['y'], 1), s['name'], s['ml'], s['code'], 3 if s['metro'] else s['big'], s['hi']] for s in S], tracks=tr, platforms=pl,
           lines=[[r['name'], 1 if r['metro'] else 0, [[(i + 1) * d for i, d in w] for w in r['ways']], [[v for k, s in w for v in (k, round(s))] for w in r['stops']], [round(v) for v in r['len']]] for r in routes])
f = os.path.join(OUT, 'rails.json'); json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); say(os.path.getsize(f) // 1024, 'KB')
