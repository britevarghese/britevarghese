#!/usr/bin/env python3
# Kerala's four international airports, from the map: runways, taxiways, aprons, stands, terminals, towers, hangars (OpenStreetMap); the plane the whole field lies in (the survey's ground along the
# runway, made straight); and the way from each end of the runway to each stand and back, over the taxiways.
#
#   python3 tools/kerala/build_airports.py [kerala.osm.pbf]      (after build_tiles.py)      -> public/assets/world/kerala/airports.json
#
# Data (c) OpenStreetMap contributors, ODbL.
import base64, collections, heapq, json, math, os, sys, time
import numpy as np, osmium
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000; GRID = 33
def xz(lon, lat): return (-(lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
AP = {'CNN': ('Kannur International Airport', 'കണ്ണൂർ അന്താരാഷ്ട്ര വിമാനത്താവളം', 80000, 213900, 'Kannur'), 'COK': ('Cochin International Airport', 'കൊച്ചി അന്താരാഷ്ട്ര വിമാനത്താവളം', -13300, 18900, 'Kochi'),
      'CCJ': ('Calicut International Airport', 'കോഴിക്കോട് അന്താരാഷ്ട്ര വിമാനത്താവളം', 35300, 127700, 'Kozhikode'), 'TRV': ('Thiruvananthapuram International Airport', 'തിരുവനന്തപുരം അന്താരാഷ്ട്ര വിമാനത്താവളം', -70700, -165900, 'Thiruvananthapuram')}
t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)
class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.w = []
    def way(s, w):
        t = w.tags
        if 'aeroway' not in t: return
        P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()]
        if len(P) > 1: s.w.append((dict(t), P, [n.ref for n in w.nodes if n.location.valid()]))
R = Read(); R.apply_file(PBF, locations=True); say(len(R.w), 'ways')
tiles = {}
def ground(x, z):
    e, n = -x, z; k = (math.floor(e / TILE), math.floor(n / TILE))
    if k not in tiles:
        f = os.path.join(OUT, 't', f'{k[0]}_{k[1]}.bin'); g = None
        if os.path.exists(f):
            b = open(f, 'rb').read(8 + 20 + GRID * GRID * 2); o = 4
            for _ in range(3):
                while b[o] & 0x80: o += 1
                o += 1
            g = np.frombuffer(b[o:o + GRID * GRID * 2], '<i2').reshape(GRID, GRID) / 4.0
        tiles[k] = g
    g = tiles[k]
    if g is None: return None
    u, v = (e - k[0] * TILE) / 62.5, (n - k[1] * TILE) / 62.5; i, j = min(31, int(u)), min(31, int(v)); u -= i; v -= j
    return float(g[j, i] * (1 - u) * (1 - v) + g[j, i + 1] * u * (1 - v) + g[j + 1, i] * (1 - u) * v + g[j + 1, i + 1] * u * v)
def area(P): return abs(sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P)))) / 2
closed = lambda P: len(P) > 3 and math.dist(P[0], P[-1]) < 1
r1 = lambda P: [round(v, 1) for p in P for v in p]
out = []
for code, (name, ml, cx, cz, city) in AP.items():
    W = [(t, P, I) for t, P, I in R.w if math.hypot(P[0][0] - cx, P[0][1] - cz) < 4200]
    # the runway: its centre line, or its outline's long axis
    best = None
    for t, P, I in W:
        if t['aeroway'] != 'runway': continue
        Q = np.array(P); c = Q.mean(0); u, s, vt = np.linalg.svd(Q - c); d = vt[0]; a = (Q - c) @ d; L = a.max() - a.min()
        if best is None or L > best[0]:
            w = np.ptp((Q - c) @ np.array([-d[1], d[0]])); mid = c + d * (a.max() + a.min()) / 2 if closed(P) else None
            if mid is not None and w > 20: q = (Q - c) @ np.array([-d[1], d[0]]); mid = mid + np.array([-d[1], d[0]]) * (q.max() + q.min()) / 2; A, B = mid - d * L / 2, mid + d * L / 2
            else: i, j = int(a.argmin()), int(a.argmax()); A, B = Q[i], Q[j]
            best = (L, A, B, t)
    L, A, B, t = best; d = (B - A) / np.hypot(*(B - A)); n = np.array([-d[1], d[0]]); L = float(np.hypot(*(B - A)))
    al = np.linspace(0, L, 60); g = np.array([np.median([ground(*(A + d * a + n * o)) or 0 for o in (-40, 0, 40)]) for a in al]); k, h0 = np.polyfit(al, g, 1); k = float(np.clip(k, -0.008, 0.008)); h0 = float(np.median(g - k * al)) + 0.3
    say(code, 'runway', round(L), 'm, slope %.2f %%, survey off the plane by %.1f m at the most' % (k * 100, abs(g - h0 - k * al).max()))
    taxi, G, at = [], collections.defaultdict(list), {}
    for t, P, I in W:
        if t['aeroway'] in ('taxiway', 'taxilane') and not closed(P):
            taxi.append(P)
            for i in range(1, len(P)): a, b = I[i - 1], I[i]; at[a] = P[i - 1]; at[b] = P[i]; l = math.dist(P[i - 1], P[i]); G[a].append((b, l)); G[b].append((a, l))
    aprons = [P for t, P, I in W if t['aeroway'] == 'apron' and closed(P) and area(P) > 800]; term = [[P, t.get('name') or ''] for t, P, I in W if t['aeroway'] == 'terminal' and closed(P) and area(P) > 1500 and 'argo' not in (t.get('name') or '')]; cargo = [P for t, P, I in W if t['aeroway'] == 'terminal' and closed(P) and area(P) > 900 and 'argo' in (t.get('name') or '')]
    hang = [P for t, P, I in W if t['aeroway'] == 'hangar' and closed(P) and area(P) > 500]; tower = [P for t, P, I in W if t['aeroway'] in ('tower',) and len(P) > 3]; bridges = [P for t, P, I in W if t['aeroway'] == 'jet_bridge']
    # stands: the ends of the mapped lead-in lines, else places along the aprons' edge by the terminal
    stands = []
    for t, P, I in W:
        if t['aeroway'] == 'parking_position' and not closed(P):
            T = min(((math.dist(p, q), 0 if p is P[0] else 1) for p in (P[0], P[-1]) for P2, _ in term for q in P2), default=(1e9, 0))
            e = P if T[1] else P[::-1]; v = np.array(e[-1]) - np.array(e[max(0, len(e) - 3)]); l = np.hypot(*v)
            if l > 1 and T[0] < 160: stands.append((T[0], e[-1], (v / l).tolist(), I))
    stands.sort(key=lambda q: q[0]); S = []
    for q in stands:
        if all(math.dist(q[1], o[1]) > 44 for o in S): S.append(q)
        if len(S) >= 6: break
    if len(S) < 3 and term:   # (none mapped: noses to the terminal, 48 m apart along its side to the apron)
        P = np.array(max(term, key=lambda q: area(q[0]))[0]); c = np.mean(P, 0); ac = np.mean([np.mean(a, 0) for a in aprons], 0) if aprons else A + d * L / 2; side = np.sign((ac - c) @ n) or 1; ex = (P - c) @ d; lo, hi = ex.min(), ex.max(); far = ((P - c) @ n * side).max(); m = max(2, min(5, int((hi - lo + 40) / 48)))
        for i in range(m): p = c + d * ((lo + hi) / 2 + (i - (m - 1) / 2) * 48) + n * side * (far + 26); S.append((26, p.tolist(), (-n * side).tolist(), []))
    # (the map's lines often stop short of one another: joined where one can roll straight across, on apron, taxiway or runway all the way)
    SEG = np.array([(*P[i - 1], *P[i]) for P in taxi for i in range(1, len(P))])
    def paved(Q):
        q = Q - A; a_, c_ = q @ d, q @ n; ok = (abs(c_) < 29) & (a_ > -55) & (a_ < L + 55); v = SEG[:, 2:] - SEG[:, :2]; l2 = np.maximum((v * v).sum(1), 1e-9)
        w = Q[:, None, :] - SEG[None, :, :2]; u = np.clip((w * v).sum(2) / l2, 0, 1); ok |= (np.hypot(*np.moveaxis(w - u[..., None] * v, 2, 0)).min(1) < 13)
        for P in aprons:
            c = np.zeros(len(Q), bool)
            for i in range(len(P)): a0, b0 = P[i - 1], P[i]; c ^= ((a0[1] > Q[:, 1]) != (b0[1] > Q[:, 1])) & (Q[:, 0] < (b0[0] - a0[0]) * (Q[:, 1] - a0[1]) / (b0[1] - a0[1] or 1e-9) + a0[0])
            ok |= c
        return ok
    for i, (_, p, v, _I) in enumerate(S): at[('stand', i)] = (p[0] - v[0] * 62, p[1] - v[1] * 62)
    rw = list(range(0, int(L), 60))   # (and the runway, along its middle)
    for i_, q in enumerate(rw):
        at[('r', q)] = tuple(A + d * q)
        if i_: G[('r', q)].append((('r', q - 60), 60.0)); G[('r', q - 60)].append((('r', q), 60.0))
    for _ in range(12):   # (piece by piece: the nearest two places of two pieces that can be joined)
        comp, k_ = {}, 0
        for i in at:
            if i in comp: continue
            comp[i] = k_; st_ = [i]
            while st_:
                for j, _l in G[st_.pop()]:
                    if j not in comp: comp[j] = k_; st_.append(j)
            k_ += 1
        ids = list(at); XYn = np.array([at[i] for i in ids]); cm = np.array([comp[i] for i in ids]); D2 = np.hypot(XYn[:, None, 0] - XYn[None, :, 0], XYn[:, None, 1] - XYn[None, :, 1]); D2[cm[:, None] == cm[None, :]] = 1e9; I2, J2 = np.nonzero(np.triu(D2 < 420)); o_ = np.argsort(D2[I2, J2])[:1600]; seen = set(); new = 0
        for q in o_:
            i, j = I2[q], J2[q]; key = (min(cm[i], cm[j]), max(cm[i], cm[j]))
            if key in seen: continue
            l = D2[i, j]; m_ = max(1, int(l / 10)); line_ = XYn[i] + (XYn[j] - XYn[i]) * np.linspace(0, 1, m_ + 1)[:, None]
            if paved(line_).all(): G[ids[i]].append((ids[j], l * 1.4)); G[ids[j]].append((ids[i], l * 1.4)); seen.add(key); new += 1
        if not new: break
    # the ways: by the taxiways' own net, from where it leaves the runway to by the stand
    on = {i for i, p in at.items() if abs((np.array(p) - A) @ n) < 26 and -30 < (np.array(p) - A) @ d < L + 30}
    def way(src, goal):   # (dijkstra; src: {node: cost})
        D, prev, H = dict(src), {}, [(c, i) for i, c in src.items()]; heapq.heapify(H); near = {i: math.dist(at[i], goal) for i in at}
        while H:
            c, i = heapq.heappop(H)
            if c > D[i]: continue
            for j, l in G[i]:
                w = c + l * (3 if j in on and i in on else 1)
                if w < D.get(j, 1e18): D[j] = w; prev[j] = i; heapq.heappush(H, (w, j))
        e = min((i for i in D), key=lambda i: near[i] * 2.2 + D[i] * 0.02 if near[i] < 400 else 1e9, default=None)
        if e is None: return None
        q = [e]
        while q[-1] in prev: q.append(prev[q[-1]])
        return [at[i] for i in q[::-1]]
    along = lambda i: float((np.array(at[i]) - A) @ d); routes = []
    for _, p, v, _I in S:
        r = []
        for end in (0, 1):   # (landing from this end: out by a turning 1,300 m on or more; taking off from it: in by one near the start)
            f = (lambda i: along(i)) if end == 0 else (lambda i: L - along(i)); src = {i: abs(f(i) - 1700) * 0.6 for i in on if f(i) > 1250} or {i: L - f(i) for i in on}; a = way(src, p); s2 = {i: f(i) * 1.0 for i in on if f(i) < L * 0.45} or {i: f(i) for i in on}; b = way(s2, p); r.append([r1(a) if a else None, r1(b[::-1]) if b else None])
        routes.append(dict(at=[round(p[0], 1), round(p[1], 1)], yaw=round(math.atan2(v[0], v[1]), 3), ways=r))
    say('  ', len(taxi), 'taxiways,', len(aprons), 'aprons,', len(term), 'terminals,', len(S), 'stands,', sum(1 for r in routes for w in r['ways'] for q in w if q), 'ways to them')
    # how far every place is from what's paved or built there, on a 20 m grid (a byte, two metres each): the ground's flat to there and eases out beyond (Airports.js)
    segs = [(A - d * 60, B + d * 60, 75.0)] + [(np.array(P[i - 1]), np.array(P[i]), 26.0) for P in taxi for i in range(1, len(P))]; polys = [(np.array(P), 24.0) for P in aprons + [q[0] for q in term] + cargo + hang + tower]
    allp = np.concatenate([np.array([s_[0], s_[1]]) for s_ in segs] + [q[0] for q in polys]); x0, z0 = np.floor(allp.min(0) / 20) * 20 - 520; x1, z1 = np.ceil(allp.max(0) / 20) * 20 + 520; gw, gh = int((x1 - x0) / 20) + 1, int((z1 - z0) / 20) + 1
    GX, GZ = np.meshgrid(x0 + 20 * np.arange(gw), z0 + 20 * np.arange(gh)); Dm = np.full(GX.shape, 1e9)
    def seg(a, b): v = b - a; l2 = max(1e-9, float(v @ v)); u = np.clip(((GX - a[0]) * v[0] + (GZ - a[1]) * v[1]) / l2, 0, 1); return np.hypot(a[0] + u * v[0] - GX, a[1] + u * v[1] - GZ)
    for a, b, w in segs: Dm = np.minimum(Dm, seg(a, b) - w)
    for q, w in polys:
        inn = np.zeros(GX.shape, bool); e = np.full(GX.shape, 1e9)
        for i in range(len(q)):
            a, b = q[i - 1], q[i]; e = np.minimum(e, seg(a, b)); c = (a[1] > GZ) != (b[1] > GZ); inn ^= c & (GX < (b[0] - a[0]) * (GZ - a[1]) / np.where(b[1] == a[1], 1e-9, b[1] - a[1]) + a[0])
        Dm = np.minimum(Dm, np.where(inn, -w, e - w))
    zone = dict(x0=float(x0), z0=float(z0), w=gw, h=gh, d=base64.b64encode(np.clip(np.maximum(Dm, 0) / 2, 0, 255).astype(np.uint8).tobytes()).decode())
    out.append(dict(zone=zone, code=code, name=name, ml=ml, city=city, a=[round(float(v), 1) for v in A], b=[round(float(v), 1) for v in B], h0=round(h0, 2), k=round(k, 6), taxi=[r1(P) for P in taxi], aprons=[r1(P) for P in aprons], term=[[r1(P), q] for P, q in term], cargo=[r1(P) for P in cargo], hangars=[r1(P) for P in hang], tower=[r1(P) for P in tower], bridges=[r1(P) for P in bridges], stands=routes))
f = os.path.join(OUT, 'airports.json'); json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); say(os.path.getsize(f) // 1024, 'KB')
