#!/usr/bin/env python3
# Where Kerala plays: every stadium, football ground and turf, cricket and volleyball ground, court, playground and swimming pool on the map (OpenStreetMap), with its real place, direction, size and name.
#
#   python3 tools/kerala/build_grounds.py [kerala.osm.pbf]      (after build_tiles.py)      -> public/assets/world/kerala/grounds.json
#
# { t: { "tx,tz": [[kind, x, z, yaw, half length, half width, name, extra, level]...] } }   kind: 0 stadium 1 football 2 cricket 3 volleyball 4 badminton 5 basketball 6 tennis 7 playground 8 pool 9 open ground; a stadium's
# extra: its outline round (x, z), metres.   Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, sys, time
import numpy as np, osmium
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000
def xz(lon, lat): return (-(lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
SPORT = {'soccer': 1, 'football': 1, 'futsal': 1, 'cricket': 2, 'volleyball': 3, 'badminton': 4, 'basketball': 5, 'tennis': 6}; WAY = {0: (40, 160), 1: (11, 62), 2: (14, 80), 3: (8, 11), 4: (6.2, 8), 5: (11, 16), 6: (10, 19), 7: (4, 30), 8: (2.5, 27), 9: (12, 70)}
t0 = time.time(); say = lambda *a: print(f'{time.time() - t0:5.0f} s', *a, flush=True)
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
            g = np.frombuffer(b[o:o + 33 * 33 * 2], '<i2').reshape(33, 33) / 4.0
        tiles[k] = g
    g = tiles[k]
    if g is None: return None
    u, v = (e - k[0] * TILE) / 62.5, (n - k[1] * TILE) / 62.5; i, j = min(31, int(u)), min(31, int(v)); u -= i; v -= j
    return float(g[j, i] * (1 - u) * (1 - v) + g[j, i + 1] * u * (1 - v) + g[j + 1, i] * (1 - u) * v + g[j + 1, i + 1] * u * v)
def rect(P):
    # the smallest rectangle round it: middle, direction of its longer side (game yaw: z = cos), half length, half width
    Q = np.array(P); best = None
    for i in range(len(Q)):
        d = Q[i] - Q[i - 1]; l = math.hypot(*d)
        if l < 0.4: continue
        u = d / l; n = np.array([-u[1], u[0]]); a, b = Q @ u, Q @ n; w, h = np.ptp(a), np.ptp(b)
        if best is None or w * h < best[0]: c = u * (a.max() + a.min()) / 2 + n * (b.max() + b.min()) / 2; best = (w * h, c, u if w >= h else n, max(w, h) / 2, min(w, h) / 2)
    return best and (best[1][0], best[1][1], math.atan2(best[2][0], best[2][1]), best[3], best[4])
def area(P): return abs(sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P)))) / 2
class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.L = []; s.nodes = 0
    def kind(s, t):
        l = t.get('leisure'); sp = (t.get('sport') or '').split(';')[0].split(',')[0].strip()
        if l == 'stadium': return 0
        if l == 'pitch': return SPORT.get(sp, 9 if sp in ('', 'multi', 'athletics', 'field_hockey', 'running') else None)
        if l == 'sports_centre' and sp in SPORT: return SPORT[sp]
        if l == 'playground': return 7
        if l == 'swimming_pool': return 8
        if t.get('landuse') == 'recreation_ground': return 9
    def way(s, w):
        t = w.tags
        if 'leisure' not in t and t.get('landuse') != 'recreation_ground': return
        k = s.kind(t)
        if k is None or not w.is_closed(): return
        P = [xz(n.lon, n.lat) for n in w.nodes if n.location.valid()][:-1]
        if len(P) > 2: s.L.append((k, P, t.get('name:en') or t.get('name') or '', 'building' in t or t.get('indoor') == 'yes'))
R = Read(); R.apply_file(PBF, locations=True); say(len(R.L), 'outlines')
out = collections.defaultdict(list); C = collections.Counter(); taken = collections.defaultdict(list)
for k, P, nm, ind in sorted(R.L, key=lambda e: (e[0] != 0, -area(e[1]))):
    q = rect(P)
    if not q or ind and k != 0: continue
    x, z, yaw, hl, hw = q
    if k == 0 and hw < 20 and hw > 9: k = 1   # (called a stadium, the size of a pitch)
    lo, hi = WAY[k]; fill = area(P) / (4 * hl * hw + 1e-9)
    if hw < lo / 2 or fill < 0.5: C['too small or odd', k] += 1; continue
    if k == 9 and hw * hl < 260: continue
    if k == 7 and hl > 60: k = 9   # (a whole ground by that name)
    # one inside another: a pitch in a stadium is the stadium's own; the same one mapped twice
    c = (int(x // 200), int(z // 200)); dup = False
    for a in range(-1, 2):
        for b in range(-1, 2):
            for o in taken[(c[0] + a, c[1] + b)]:
                if math.hypot(o[1] - x, o[2] - z) < max(o[5], hw) * 0.8 and o[0] != 8:
                    if o[0] == 0 and k in (1, 2, 9): o[7]['p'] = [round(x - o[1], 1), round(z - o[2], 1), round(yaw, 3), round(hl, 1), round(hw, 1), k]
                    dup = True
    if dup: C['in another', k] += 1; continue
    # the level it lies at: the middle of the ground's heights there
    fx, fz = math.sin(yaw), math.cos(yaw); H = [ground(x + fx * a * hl + fz * b * hw, z + fz * a * hl - fx * b * hw) for a in (-1, -.5, 0, .5, 1) for b in (-1, 0, 1)]; H = [h for h in H if h is not None]
    if not H or min(H) < 0.4 and k != 8: C['in the water', k] += 1; continue
    if max(H) - min(H) > 14: C['too steep', k] += 1; continue
    r = [k, round(x, 1), round(z, 1), round(yaw, 3), round(hl, 1), round(hw, 1), nm, {'o': [round(v, 1) for p in P for v in (p[0] - x, p[1] - z)]} if k == 0 else 0, round(float(np.median(H)), 1)]; taken[c].append(r); C[k] += 1
    out[f'{math.floor(-x / TILE)},{math.floor(z / TILE)}'].append(r)
json.dump({'t': out}, open(os.path.join(OUT, 'grounds.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
say(dict(C)); say(round(os.path.getsize(os.path.join(OUT, 'grounds.json')) / 1024), 'KB')
near = lambda X, Z, r: sorted((round(math.hypot(o[1] - X, o[2] - Z)), o[0], o[6], o[4], o[5]) for L in out.values() for o in L if math.hypot(o[1] - X, o[2] - Z) < r)[:14]
print('Kannur', near(98566, 209513, 2600)); print('Kaloor', near(-2500, 1700, 2500)); print('Peravoor', near(73750, 199400, 4000)); print('stadiums', [(o[6], o[4], o[5], 'p' in o[7]) for L in out.values() for o in L if o[0] == 0 and o[6]][:24])
