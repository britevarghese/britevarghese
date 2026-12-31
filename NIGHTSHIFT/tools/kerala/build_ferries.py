#!/usr/bin/env python3
# Kerala's boats that carry people, from the map (OpenStreetMap): the jetties and the lines between them - the government's passenger boats, Kochi's Water Metro, the vehicle ferries, the rafts for cars (junkar) and
# the small crossings (kadathu) -, each sailed over the water as the game has it (public/assets/world/kerala/t): never over land, off the banks by as much as the boat needs, along the canals the map's line takes.
# Times aren't in the map: how often each runs is worked out in the game (src/water/Ferries.js), not the printed timetable.
#
#   pip install osmium shapely scipy numpy
#   python3 tools/kerala/build_ferries.py [kerala.osm.pbf]      (the same file as build_tiles.py's)      -> public/assets/world/kerala/ferries.json
#
# { v, s: [[x, z, landx, landz, "name", "Malayalam name", which kinds call]], l: [{ n: name, k: kind, s: [stop, ...], at: [metres along, ...], p: [x, z, room, ...] in decimetres, the first whole and then steps }] }: x west, z north, as the game has it.
# Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, re, struct, sys
import numpy as np, osmium
from shapely import prepared
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union
from scipy import ndimage, sparse
from scipy.sparse import csgraph
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); K = os.path.join(ROOT, 'public/assets/world/kerala'); OUT = os.path.join(K, 'ferries.json')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000; GRID = 33
en = lambda lon, lat: ((lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
say = lambda *a: print(*a, flush=True)
# kind: how much water it needs on each side of its middle (m), how it lies at a stop (a: alongside, b: its bow at the bank), how long it is
KIND = dict(swtd=(4.2, 'a', 20), metro=(6, 'a', 24.8), roro=(7.5, 'b', 27), junkar=(4.5, 'b', 14), kadathu=(1.8, 'b', 9), tour=(4.2, 'a', 18))
# the services: name, kind, stops by their names on the map (or lat,lon and a name; ~ before a name: goes by without a stop)
S = [
 ('Parassinikkadavu - Azhikkal', 'swtd', ['11.9831,75.4024|Parassinikkadavu|പറശ്ശിനിക്കടവ്', '11.9310,75.3545|Valapattanam|വളപട്ടണം', '11.9446,75.3109|Azhikkal|അഴീക്കൽ']),
 ('Azhikkal - Mattul', 'swtd', ['11.9446,75.3109|Azhikkal|അഴീക്കൽ', '11.9518,75.3048|Mattul|മാട്ടൂൽ']),
 ('Dharmadam - Erinholi', 'kadathu', ['11.7779,75.4539|Dharmadam|ധർമ്മടം', '11.7870,75.4636|Moythu Bridge|മൊയ്തുപാലം']),
 ('Beypore - Chaliyam', 'junkar', ['11.1650,75.8075|Beypore|ബേപ്പൂർ', '11.1610,75.8100|Chaliyam|ചാലിയം']),
 ('Ponnani - Padinjarekkara', 'junkar', ['10.7870,75.9200|Ponnani|പൊന്നാനി', '10.7980,75.9130|Padinjarekkara|പടിഞ്ഞാറേക്കര']),
 ('High Court - Vypin', 'metro', ['High Court Water Metro', 'Vypin Water Metro']), ('High Court - Fort Kochi', 'metro', ['High Court Water Metro', 'Fort Kochi Water Metro Station']),
 ('High Court - Mattancherry', 'metro', ['High Court Water Metro', 'Willingdon Island Water Metro Station', 'Mattancherry Water Metro Station']),
 ('High Court - South Chittoor', 'metro', ['High Court Water Metro', 'Bolgatty Water Metro Station', 'Mulavukad North Water Metro Terminal', 'South Chittoor Water Metro Station']),
 ('South Chittoor - Cheranalloor', 'metro', ['South Chittoor Water Metro Station', 'Eloor Water Metro', 'Cheranalloor Water Metro']), ('Vyttila - Kakkanad', 'metro', ['Vytilla Water Metro Station', 'Kakkanad Water Metro']),
 ('Ernakulam - Vypin', 'swtd', ['Ernakulam Boat Jetty', 'Embarkation Jetty@9.9701,76.2622', 'Vypin Jetty@9.9739,76.2445']), ('Ernakulam - Fort Kochi', 'swtd', ['Ernakulam Boat Jetty', 'Terminal Boat Jetty@9.9646,76.2630', 'Fort Kochi@9.9691,76.2519']),
 ('Ernakulam - Mattancherry', 'swtd', ['Ernakulam Boat Jetty', 'Terminal Boat Jetty@9.9646,76.2630', 'Mattanchery Ernakulam jetty@9.9578,76.2606']),
 ('Fort Kochi - Vypin (vehicles)', 'roro', ['Fort Kochi Junkar Jetty', '9.9722,76.2441|Vypin Ro-Ro|വൈപ്പിൻ റോ-റോ']),
 ('High Court - Mulavukad', 'swtd', ['Ernakulam Ferry Terminal@9.9846,76.2723', 'Thanthonni Thuruth Ferry', 'Ponjikkara Ferry Terminal', 'Ponnarimangalam Ferry', 'Mulavukadu North', 'Mulavukadu Panchayat']),
 ('Chittoor - Eloor', 'swtd', ['Chittoor Ferry', 'Moolampilly', 'Pizhala', 'Kanjirakkadu Ferry', 'Eloor Ferry']), ('Chittoor - Kadamakkudy', 'swtd', ['Chittoor Ferry', 'Moolampilly', 'Thekke Jetty', 'Paliyamthuruth Central Ferry', 'Kadamakudy']),
 ('Eramalloor - Kudapuram', 'junkar', ['9.8299,76.3218|Eramalloor|എരമല്ലൂർ', '9.8303,76.3236|Kudapuram|കുടപുറം']), ('Poothotta - Vathikadu', 'junkar', ['Poothotta Jankar', 'Vathikadu Jankar Jetty']),
 ('Panavally - Poothotta', 'swtd', ['Panavally perumbalam boat jetty', 'Market Jetty', 'Mukkam Jetty', '9.8450,76.3780|Poothotta|പൂത്തോട്ട']), ('Vaikom - Thavanakkadavu', 'swtd', ['Vaikom Boat Jetty', 'Thavanakadav']),
 ('Muhamma - Kumarakom', 'swtd', ['Muhamma Boat Jetty', 'Kumarakam Boat Jetty']), ('Muhamma - Pathiramanal', 'tour', ['Muhamma Boat Jetty', 'Pathiramanal Island']), ('Kannankara - Maniyaparambu', 'swtd', ['Kannankara', 'Maniaparambu Jetty']),
 ('Alappuzha - Nedumudi', 'swtd', ['Bus Stand Boat Jetty', 'Nehru Trophy Ferry Station', 'Punchiri Boat Jetty', 'Bharghavan Boat Jetty', '9.4438,76.4051|Nedumudi|നെടുമുടി']),
 ('Alappuzha - Kainakary', 'swtd', ['Bus Stand Boat Jetty', 'Nehru Trophy Ferry Station', 'N.S.S. Boatjetty', 'Chirayil', 'Palli Jetty']), ('Alappuzha - Kottayam', 'swtd', ['Bus Stand Boat Jetty', 'Krishnankutty Moola', 'Kodimatha Boat Jetty']),
 ('Kollam - Koivila', 'swtd', ['Kollam KSWTD Ferry Terminal', 'Kureeppuzha Boat Jetty', 'Sambranikodi Boat Jetty', 'Pavumba Boat Jetty', 'Ashtamudi Boat Jetty', 'Koivila Boat Jetty']), ('Ashtamudi - Pezhumthuruthu', 'swtd', ['Ashtamudi Boat Jetty', 'Pezumthuruthu Boat jetty', 'Pattomthuruthu', 'Perungalam Boat Jetty']),
 ('Perumon - Munroe Island', 'junkar', ['8.9700,76.6140|Perumon|പെരുമൺ', '8.9760,76.6080|Munroe Island|മൺറോത്തുരുത്ത്']), ('Kavanad - Sambranikodi', 'tour', ['Kavandu Boat Jetty', 'Sambranikodi Boat Jetty', 'Sambranikodi Island']),
 ('Thekkady boat landing - Periyar lake', 'tour', ['9.5758,77.1800|Thekkady|തേക്കടി', '9.5565,77.1713|Lake Palace|ലേക്ക് പാലസ്']),
]
ML = {'High Court Water Metro': 'ഹൈക്കോടതി', 'Vypin Water Metro': 'വൈപ്പിൻ', 'Fort Kochi Water Metro Station': 'ഫോർട്ട് കൊച്ചി', 'Willingdon Island Water Metro Station': 'വില്ലിങ്ടൺ ഐലൻഡ്', 'Mattancherry Water Metro Station': 'മട്ടാഞ്ചേരി', 'Bolgatty Water Metro Station': 'ബോൾഗാട്ടി', 'Mulavukad North Water Metro Terminal': 'മുളവുകാട് നോർത്ത്', 'South Chittoor Water Metro Station': 'സൗത്ത് ചിറ്റൂർ', 'Eloor Water Metro': 'ഏലൂർ', 'Cheranalloor Water Metro': 'ചേരാനല്ലൂർ', 'Vytilla Water Metro Station': 'വൈറ്റില', 'Kakkanad Water Metro': 'കാക്കനാട്',
 'Ernakulam Boat Jetty': 'എറണാകുളം ബോട്ട് ജെട്ടി', 'Embarkation Jetty': 'എംബാർക്കേഷൻ ജെട്ടി', 'Vypin Jetty': 'വൈപ്പിൻ', 'Terminal Boat Jetty': 'ടെർമിനൽ ജെട്ടി', 'Fort Kochi': 'ഫോർട്ട് കൊച്ചി', 'Mattanchery Ernakulam jetty': 'മട്ടാഞ്ചേരി', 'Fort Kochi Junkar Jetty': 'ഫോർട്ട് കൊച്ചി', 'Ernakulam Ferry Terminal': 'ഹൈക്കോടതി ജെട്ടി', 'Thanthonni Thuruth Ferry': 'താന്തോന്നിത്തുരുത്ത്', 'Ponjikkara Ferry Terminal': 'പോഞ്ഞിക്കര', 'Ponnarimangalam Ferry': 'പൊന്നാരിമംഗലം', 'Mulavukadu North': 'മുളവുകാട് നോർത്ത്', 'Mulavukadu Panchayat': 'മുളവുകാട് പഞ്ചായത്ത്', 'Chittoor Ferry': 'ചിറ്റൂർ', 'Moolampilly': 'മൂലമ്പിള്ളി', 'Pizhala': 'പിഴല', 'Kanjirakkadu Ferry': 'കാഞ്ഞിരക്കാട്', 'Eloor Ferry': 'ഏലൂർ', 'Thekke Jetty': 'തെക്കേ ജെട്ടി', 'Paliyamthuruth Central Ferry': 'പാലിയംതുരുത്ത്', 'Kadamakudy': 'കടമക്കുടി',
 'Poothotta Jankar': 'പൂത്തോട്ട', 'Vathikadu Jankar Jetty': 'വാത്തികാട്', 'Panavally perumbalam boat jetty': 'പാണാവള്ളി', 'Market Jetty': 'മാർക്കറ്റ് ജെട്ടി', 'Mukkam Jetty': 'മുക്കം', 'Vaikom Boat Jetty': 'വൈക്കം', 'Thavanakadav': 'തവണക്കടവ്', 'Muhamma Boat Jetty': 'മുഹമ്മ', 'Kumarakam Boat Jetty': 'കുമരകം', 'Pathiramanal Island': 'പാതിരാമണൽ', 'Kannankara': 'കണ്ണങ്കര', 'Maniaparambu Jetty': 'മണിയാപറമ്പ്', 'Bus Stand Boat Jetty': 'ആലപ്പുഴ', 'Nehru Trophy Ferry Station': 'നെഹ്റു ട്രോഫി', 'Krishnapuram Boat Jetty': 'കൃഷ്ണപുരം', 'N.S.S. Boatjetty': 'എൻ.എസ്.എസ്. ജെട്ടി', 'Chirayil': 'ചിറയിൽ', 'Palli Jetty': 'പള്ളി ജെട്ടി', 'Punchiri Boat Jetty': 'പുഞ്ചിരി', 'Bharghavan Boat Jetty': 'ഭാർഗവൻ', 'Krishnankutty Moola': 'കൃഷ്ണൻകുട്ടി മൂല', 'Kodimatha Boat Jetty': 'കോട്ടയം കോടിമത',
 'Kollam KSWTD Ferry Terminal': 'കൊല്ലം', 'Kureeppuzha Boat Jetty': 'കുരീപ്പുഴ', 'Sambranikodi Boat Jetty': 'സാമ്പ്രാണിക്കോടി', 'Sambranikodi Island': 'സാമ്പ്രാണിക്കോടി തുരുത്ത്', 'Pavumba Boat Jetty': 'പാവുമ്പ', 'Ashtamudi Boat Jetty': 'അഷ്ടമുടി', 'Koivila Boat Jetty': 'കോയിവിള', 'Pezumthuruthu Boat jetty': 'പെഴുംതുരുത്ത്', 'Pattomthuruthu': 'പട്ടംതുരുത്ത്', 'Perungalam Boat Jetty': 'പെരുങ്ങാലം', 'Kavandu Boat Jetty': 'കാവനാട്'}
EN = {'N.S.S. Boatjetty': 'N.S.S.', 'Bharghavan Boat Jetty': 'Bhargavan', 'Vytilla Water Metro Station': 'Vyttila', 'Bus Stand Boat Jetty': 'Alappuzha', 'Kodimatha Boat Jetty': 'Kottayam', 'Kollam KSWTD Ferry Terminal': 'Kollam', 'Thavanakadav': 'Thavanakkadavu', 'Kumarakam Boat Jetty': 'Kumarakom', 'Kavandu Boat Jetty': 'Kavanad', 'Maniaparambu Jetty': 'Maniyaparambu', 'Kadamakudy': 'Kadamakkudy', 'Ernakulam Ferry Terminal': 'High Court', 'Mattanchery Ernakulam jetty': 'Mattancherry', 'Pezumthuruthu Boat jetty': 'Pezhumthuruthu', 'Krishnankutty Moola': 'Krishnankutty Moola'}
plain = lambda s: EN.get(s) or re.sub(r'\s*(Water Metro.*|Boat Jetty|Ferry Terminal|Ferry Station|Ferry|Junkar Jetty|Jankar Jetty|Jankar|Jetty|jetty)$', '', s) or s

# ---- the map: jetties and ferry lines
class Map(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.at = []; s.way = []
    def node(s, n):
        t = n.tags
        if t.get('amenity') == 'ferry_terminal' or t.get('ferry') == 'yes': s.at.append((t.get('name:en') or t.get('name') or '', t.get('name:ml') or '', n.location.lat, n.location.lon))
    def way(s, w):
        t = w.tags; fer = t.get('route') == 'ferry'; term = t.get('amenity') == 'ferry_terminal' or (t.get('man_made') == 'pier' and 'name' in t)
        if not (fer or term): return
        try: P = [(n.lat, n.lon) for n in w.nodes]
        except Exception: return
        if term: s.at.append((t.get('name:en') or t.get('name') or '', t.get('name:ml') or '', sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)))
        else: s.way.append((w.id, t.get('name') or '', t.get('motor_vehicle') == 'yes', [en(b, a) for a, b in P]))
CACHE = os.environ.get('FERRY_CACHE'); M = Map()
if CACHE and os.path.exists(CACHE): M.at, M.way = json.load(open(CACHE))
else:
    M.apply_file(PBF, locations=True)
    if CACHE: json.dump([M.at, M.way], open(CACHE, 'w'))
say(len(M.at), 'jetties,', len(M.way), 'ferry lines on the map')
def find(q):
    if '|' in q: ll, n, ml = q.split('|'); la, lo = map(float, ll.split(',')); return (n, ml, *en(lo, la))
    n, _, h = q.partition('@'); L = [a for a in M.at if a[0].lower() == n.lower()] or [a for a in M.at if a[0].lower().startswith(n.lower())]
    if h: la, lo = map(float, h.split(',')); L = sorted(L, key=lambda a: math.hypot(a[2] - la, a[3] - lo)) or [(n, '', la, lo)]
    if not L: raise SystemExit(f'no jetty called {n}')
    return (plain(n), ML.get(n) or L[0][1], *en(L[0][3], L[0][2]))

# ---- the game's water: the areas of each tile, and its rivers and canals drawn as lines
_t = {}
def tile(tx, tz):
    if (tx, tz) in _t: return _t[tx, tz]
    f = os.path.join(K, 't', f'{tx}_{tz}.bin'); out = []
    if os.path.exists(f):
        b = open(f, 'rb').read(); o = 4
        def uv():
            nonlocal o; v = sh = 0
            while True:
                c = b[o]; o += 1; v += (c & 127) << sh; sh += 7
                if not c & 128: return v
        def sv(): v = uv(); return -(v + 1) // 2 if v & 1 else v // 2
        def line(): return [(sv() * 2, sv() * 2) for _ in range(uv())]
        def whole(L):
            x = y = 0; R = []
            for a, c in L: x += a; y += c; R.append((tx * TILE + x / 10, tz * TILE + y / 10))
            return R
        for _ in range(3): sv()
        o += GRID * GRID * 2
        for _ in range(uv()): L = uv(); o += L
        for _ in range(uv()):
            for _ in range(7): sv()
            line()
        for _ in range(uv()): uv(); uv(); line()
        for _ in range(uv()):
            uv(); R = [whole(line()) for _ in range(uv())]
            if R and len(R[0]) > 2: out.append(Polygon(R[0], [r for r in R[1:] if len(r) > 2]).buffer(0))
        for _ in range(uv()):
            uv()
            for _ in range(uv()): line()
        for _ in range(uv()):
            k, wd = uv(), uv(); L = whole(line())
            if k != 3 and len(L) > 1 and wd >= 60: out.append(LineString(L).buffer(max(1.5, wd / 20), cap_style=2))
    _t[tx, tz] = out; return out
C = 4.0
class Water:   # a raster of it round some places: how far each spot is from the bank
    def __init__(s, x0, y0, x1, y1):
        s.x0 = math.floor(x0 / C) * C; s.y0 = math.floor(y0 / C) * C; s.w = int((x1 - s.x0) / C) + 2; s.h = int((y1 - s.y0) / C) + 2; A = np.zeros((s.h, s.w), bool)
        from shapely import contains_xy
        for tx in range(math.floor(s.x0 / TILE), math.floor(x1 / TILE) + 1):
            for tz in range(math.floor(s.y0 / TILE), math.floor(y1 / TILE) + 1):
                for g in tile(tx, tz):
                    a, b, c, d = g.bounds if not g.is_empty else (0, 0, 0, 0); i0, i1 = max(0, int((a - s.x0) / C)), min(s.w, int((c - s.x0) / C) + 2); j0, j1 = max(0, int((b - s.y0) / C)), min(s.h, int((d - s.y0) / C) + 2)
                    if i1 <= i0 or j1 <= j0: continue
                    X, Y = np.meshgrid(s.x0 + (np.arange(i0, i1) + 0.5) * C, s.y0 + (np.arange(j0, j1) + 0.5) * C); A[j0:j1, i0:i1] |= contains_xy(g, X, Y)
        s.A = A; s.D = np.maximum(0, ndimage.distance_transform_edt(A) * C - C / 2).astype(np.float32)
    def ij(s, x, y): return int((x - s.x0) / C), int((y - s.y0) / C)
    def room(s, x, y):
        i, j = s.ij(x, y); return float(s.D[j, i]) if 0 <= i < s.w and 0 <= j < s.h else 0.0
    def xy(s, i, j): return s.x0 + (i + 0.5) * C, s.y0 + (j + 0.5) * C

def berth(W, x, y, kind, lab=None, comp=0, ext=0.55, taken=()):   # where it lies at a jetty: (its middle, the way along the bank, the place on the bank)
    need, how, ln = KIND[kind]; R = 260; i0, j0 = W.ij(x, y); r = int(R / C); best = None
    a, b, c, d = max(0, j0 - r), min(W.h, j0 + r), max(0, i0 - r), min(W.w, i0 + r); J, I = np.nonzero((W.D[a:b, c:d] >= need + (0.5 if how == 'a' else 0)) & (True if lab is None else lab[a:b, c:d] == comp)); J += a; I += c
    if not len(I): return None
    X, Y = W.x0 + (I + 0.5) * C, W.y0 + (J + 0.5) * C; d2 = np.hypot(X - x, Y - y); near = np.argsort(d2)[:4000]
    # (the bank nearest to it)
    LJ, LI = np.nonzero(~W.A[a:b, c:d]); LX, LY = W.x0 + (LI + c + 0.5) * C, W.y0 + (LJ + a + 0.5) * C
    if not len(LX): return None
    from scipy.spatial import cKDTree
    T = cKDTree(np.stack([LX, LY], 1))
    for q in near[::3]:
        px, py = X[q], Y[q]; dl, k = T.query((px, py)); lx, ly = LX[k], LY[k]; nx, ny = (px - lx) / dl, (py - ly) / dl; far = dl - C / 2
        if how == 'a':
            if far > need + 26: continue
            ok = all(W.room(px + ny * e, py - nx * e) >= need * 0.8 for e in (-ln * ext, -ln / 2 - 4, -ln / 4, ln / 4, ln / 2 + 4, ln * ext)); m = (px, py)
        else:
            m = (lx + nx * (ln / 2 + C / 2 - 0.5), ly + ny * (ln / 2 + C / 2 - 0.5)); ok = W.room(*m) >= min(need, ln / 2 - 2) and W.room(lx + nx * (ln + 8), ly + ny * (ln + 8)) >= need
        if not ok or any(math.hypot(m[0] - t[0], m[1] - t[1]) < (ln + t[2]) / 2 + 12 for t in taken): continue   # (each line its own place at a jetty that has several)
        v = d2[q] + max(0, far - need) * 0.8
        if best is None or v < best[0]: best = (v, m, (ny, -nx) if how == 'a' else (nx, ny), (lx + nx * C / 2, ly + ny * C / 2))
        if best and d2[q] > best[0] + 30: break
    if best is None and taken: return berth(W, x, y, kind, lab, comp, ext)
    return best and best[1:]

def way(W, A, B, need, guide=None, wide=160):   # over the water from A to B, off the banks, by the map's line where there is one
    pad = 500 if guide is not None else 900; x0, x1 = min(A[0], B[0]) - pad, max(A[0], B[0]) + pad; y0, y1 = min(A[1], B[1]) - pad, max(A[1], B[1]) + pad
    if guide is not None: x0, x1 = min(x0, guide[:, 0].min() - pad), max(x1, guide[:, 0].max() + pad); y0, y1 = min(y0, guide[:, 1].min() - pad), max(y1, guide[:, 1].max() + pad)
    i0, j0 = [max(0, v) for v in W.ij(x0, y0)]; i1, j1 = W.ij(x1, y1); i1 = min(W.w, i1); j1 = min(W.h, j1); D = W.D[j0:j1, i0:i1]; ok = D >= need
    if guide is not None:
        G = np.ones_like(ok); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(guide, axis=0).T))]); q = np.linspace(0, s[-1], max(2, int(s[-1] / 3)))
        gi = ((np.interp(q, s, guide[:, 0]) - W.x0) / C).astype(int) - i0; gj = ((np.interp(q, s, guide[:, 1]) - W.y0) / C).astype(int) - j0; m = (gi >= 0) & (gj >= 0) & (gi < ok.shape[1]) & (gj < ok.shape[0]); G[gj[m], gi[m]] = 0; far = (ndimage.distance_transform_edt(G) * C).astype(np.float32)
        for P in (A, B): i, j = W.ij(*P); a0, a1, b0, b1 = max(0, j - j0 - 40), j - j0 + 41, max(0, i - i0 - 40), i - i0 + 41; far[a0:a1, b0:b1] = 0   # (free near its ends)
        ok &= far < wide
    for P in (A, B): i, j = W.ij(*P); ok[max(0, j - j0 - 2):j - j0 + 3, max(0, i - i0 - 2):i - i0 + 3] |= W.A[j0:j1, i0:i1][max(0, j - j0 - 2):j - j0 + 3, max(0, i - i0 - 2):i - i0 + 3]
    idx = np.full(ok.shape, -1, np.int32); J, I = np.nonzero(ok); idx[J, I] = np.arange(len(I)); cost = 1 + 2.2 * np.exp(-(D[J, I] - need) / 7.0); R_, C_, V = [], [], []
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = idx[max(0, -dj):ok.shape[0] - max(0, dj), max(0, -di):ok.shape[1] - max(0, di)]; b = idx[max(0, dj):, max(0, di):] if di >= 0 else idx[dj:, :ok.shape[1] + di]
        if di < 0: a = idx[:ok.shape[0] - dj, -di:]
        m = (a >= 0) & (b >= 0); a, b = a[m], b[m]; R_.append(a); C_.append(b); V.append((cost[a] + cost[b]) / 2 * C * math.hypot(dj, di))
    N = len(I); G = sparse.csr_matrix((np.concatenate(V), (np.concatenate(R_), np.concatenate(C_))), (N, N)); i, j = W.ij(*A); s = idx[j - j0, i - i0]; i, j = W.ij(*B); e = idx[j - j0, i - i0]
    if s < 0 or e < 0: return None
    dist, pre = csgraph.dijkstra(G, directed=False, indices=s, return_predecessors=True)
    if not np.isfinite(dist[e]): return None
    P = [e]
    while P[-1] != s: P.append(pre[P[-1]])
    P = np.array(P[::-1]); return np.stack([W.x0 + (I[P] + i0 + 0.5) * C, W.y0 + (J[P] + j0 + 0.5) * C], 1)

def even(P, d): s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); n = max(2, int(round(s[-1] / d)) + 1); q = np.linspace(0, s[-1], n); return np.stack([np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1])], 1)
def smooth(W, P, need, hold, n=260):   # drawn tight and rounded, wherever there's room for it; the ends held
    P = P.copy(); m = len(P)
    if m < 2 * hold + 3: return P
    for k in range(n):
        Q = P.copy(); st = 4 if k < n * 0.6 else 2 if k < n * 0.85 else 1
        for o in (st,): Q[o:-o] = (P[:-2 * o] + P[2 * o:]) / 2 * 0.5 + P[o:-o] * 0.5
        for i in range(hold, m - hold):
            if W.room(*Q[i]) >= min(need, W.room(*P[i])): P[i] = Q[i]
    return P

stops, key = [], {}
def stop(n, ml, m, land, kind, how, tan):
    for k in key.get(n, []):
        q = stops[k]
        if math.hypot(q['m'][0] - m[0], q['m'][1] - m[1]) < 25: q['k'].add(kind); return k
    stops.append(dict(n=n, ml=ml, m=m, land=land, k={kind}, tan=tan, how=how, len=KIND[kind][2])); key.setdefault(n, []).append(len(stops) - 1); return len(stops) - 1
lines, used = [], set(); only = os.environ.get('ONLY')
def sail(name, kind, at, guides):
    need, how, ln = KIND[kind]; X = [a[2] for a in at] + [q for g in guides for q in g[:, 0]]; Y = [a[3] for a in at] + [q for g in guides for q in g[:, 1]]; W = Water(min(X) - 900, min(Y) - 900, max(X) + 900, max(Y) + 900); B = []
    # (one sheet of water they all lie on: a jetty's nearest water may be a pond, or a creek cut off by a road)
    lab, _ = ndimage.label(W.D >= need * 0.55, structure=np.ones((3, 3))); common = None
    for a in at:
        i, j = W.ij(a[2], a[3]); q = lab[max(0, j - 65):j + 65, max(0, i - 65):i + 65]; ids = set(np.unique(q)) - {0}; common = ids if common is None else common & ids
    if not common: say('  !', name, ': no water common to all its stops'); return None
    size = np.bincount(lab.ravel()); comp = max(common, key=lambda c: size[c])
    for a in at:
        b = berth(W, a[2], a[3], kind, lab, comp, taken=[(*q['m'], q['len']) for q in stops if how == 'a' and q['how'] == 'a' and math.hypot(q['m'][0] - a[2], q['m'][1] - a[3]) < 400])
        if not b: say('  !', name, ': no water for it at', a[0]); return None
        B.append(b)
    P, marks = [], [0.0]; tot = 0
    for i in range(1, len(at)):
        A_, B_ = B[i - 1], B[i]; a, b = np.array(A_[0]), np.array(B_[0]); d = b - a; L0 = np.hypot(*d); d = d / (L0 or 1)
        # (the way it leaves the one and comes to the other: along the bank, or straight off it)
        ta, tb = np.array(A_[1]), np.array(B_[1])
        if how == 'a': ta = ta if ta @ d > 0 else -ta; tb = tb if tb @ d > 0 else -tb; off = min(ln * 0.8, L0 * 0.3)
        else: tb = -tb; off = min(ln * 0.6, L0 * 0.3)
        a1, b1 = a + ta * off, b - tb * off
        if W.room(*a1) < need * 0.7: a1 = a
        if W.room(*b1) < need * 0.7: b1 = b
        mid = None
        for wide in ([110, 300, 800] if guides else []) + [None]:
            for nd in (need, need * 0.75, need * 0.55):
                if wide is None: mid = way(W, a1, b1, nd)
                else:
                    g = min(guides, key=lambda g: np.hypot(*(g - a).T).min() + np.hypot(*(g - b).T).min()); ia, ib = np.hypot(*(g - a).T).argmin(), np.hypot(*(g - b).T).argmin(); g = g[min(ia, ib):max(ia, ib) + 1]
                    if len(g) < 2: g = np.stack([a, b])
                    mid = way(W, a1, b1, nd, g, wide)
                if mid is not None: break
            if mid is not None: break
        if mid is None: say('  !', name, ': no way over the water from', at[i - 1][0], 'to', at[i][0]); return None
        Q = even(np.concatenate([[a], [a1], mid[1:-1], [b1], [b]]), 5); Q = smooth(W, Q, need, max(1, math.ceil(off / 5)) + 1 if how == 'a' else 2); Q[0] = a; Q[-1] = b
        # (by a landing never nearer to the bank than it lies there: its flank went through the edge as it came in)
        if how == 'a':
            for m, lnd in ((a, np.array(A_[2])), (b, np.array(B_[2]))):
                n_ = m - lnd; n_ = n_ / (np.hypot(*n_) or 1); v = (Q - m) @ n_; near = np.hypot(*(Q - m).T) < ln * 0.55 + 22; Q[near] += np.outer(np.maximum(0, -v[near]), n_)
        P.append(Q if not P else Q[1:]); tot += float(np.hypot(*np.diff(Q, axis=0).T).sum()); marks.append(tot)
    if tot < 18: say('  !', name, ': too short'); return None
    Q = np.concatenate(P); ids = [stop(a[0], a[1], b[0], b[2], kind, how, b[1]) for a, b in zip(at, B)]; rm = np.array([W.room(*q) for q in Q]); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q, axis=0).T))])
    # (thinned: as few points as keep it within half a metre)
    keep = {0, len(Q) - 1} | {int(np.abs(s - m).argmin()) for m in marks}; st = []; K_ = sorted(keep)
    for a, b in zip(K_, K_[1:]): st.append((a, b))
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        u = Q[b] - Q[a]; L = np.hypot(*u) or 1; e = np.abs((Q[a + 1:b, 0] - Q[a, 0]) * u[1] - (Q[a + 1:b, 1] - Q[a, 1]) * u[0]) / L; k = int(e.argmax())
        if e[k] > 0.4 or b - a > 24: k = a + 1 + k if e[k] > 0.4 else (a + b) // 2; keep.add(k); st += [(a, k), (k, b)]
    I = sorted(keep); near = min(rm[4:-4]) if len(rm) > 9 else min(rm); lines.append(dict(n=name, k=kind, s=ids, P=Q[I], r=rm[I], marks=[int(np.abs(s[I] - m).argmin()) for m in marks], len=s[-1]))
    turn = 0
    for i in range(3, len(Q) - 3): u, v = Q[i] - Q[i - 3], Q[i + 3] - Q[i]; turn = max(turn, abs(math.atan2(u[0] * v[1] - u[1] * v[0], u @ v)))
    say(f'  {name}: {kind}, {s[-1]:.0f} m, {len(at)} stops, {len(I)} points, least room {near:.1f} m, sharpest turn {math.degrees(turn):.0f} deg in 15 m'); return True
def guides_of(at):
    out = []
    for w in M.way:
        g = np.array(w[3]); d = [np.hypot(*(even(g, 25) - np.array(a[2:4])).T).min() for a in at]
        if sum(q < 260 for q in d) >= 2: used.add(w[0]); span = max(np.hypot(*(g.max(0) - g.min(0))), 1); out.append((sum(q < 260 for q in d), w[0], g)) if span < 2.2 * max(math.hypot(a[2] - b[2], a[3] - b[3]) for a in at for b in at) + 800 else None   # (not the tour out to sea and the like)
    out.sort(key=lambda q: -q[0]); return [q[2] for q in out[:6]]
for name, kind, L in S:
    if only and only not in name: continue
    at = [find(q) for q in L]; sail(name, kind, at, guides_of(at))
# the small crossings: whatever other short line the map has, from bank to bank
n = 0; seen = set()
if not only:
    for w in M.way:
        g = np.array(w[3]); ln = float(np.hypot(*np.diff(g, axis=0).T).sum())
        if w[0] in used or ln > 900 or ln < 22 or np.hypot(*(g[0] - g[-1])) < 20: continue
        near = lambda p: min(((math.hypot(en(a[3], a[2])[0] - p[0], en(a[3], a[2])[1] - p[1]), a[0], a[1]) for a in M.at if a[0]), default=(1e9, '', '')); A, B = near(g[0]), near(g[-1]); nm = lambda q: (plain(q[1]), q[2]) if q[0] < 160 else ('', '')
        a, b = nm(A), nm(B); nam = w[1] if re.search(r'[a-z]{4}', w[1]) and not re.match(r'(?i)link|national|boat|ferry$', w[1]) else ''; ends = [tuple(np.round(p / 40)) for p in (g[0], g[-1])]; ek = tuple(sorted(ends))
        if ek in seen: continue
        seen.add(ek); n += bool(sail(nam or ' - '.join(q for q in dict.fromkeys((a[0], b[0])) if q) or 'Kadathu', 'junkar' if w[2] and ln > 60 else 'kadathu', [(*a, *g[0]), (*b, *g[-1])], [g]))
say(len(lines), 'lines,', len(stops), 'jetties;', n, 'small crossings;', round(sum(l['len'] for l in lines) / 1000), 'km')
def pack(l):
    o, px, pz = [], 0, 0
    for (e, nn), r in zip(l['P'], l['r']): x, z = round(-e * 10), round(nn * 10); o += [x - px, z - pz, min(99, int(r))]; px, pz = x, z
    return o
order = ['swtd', 'metro', 'roro', 'junkar', 'kadathu', 'tour']
json.dump(dict(v=1, s=[[round(-q['m'][0], 1), round(q['m'][1], 1), round(-q['land'][0], 1), round(q['land'][1], 1), q['n'], q['ml'], sum(1 << order.index(k) for k in q['k'])] for q in stops], l=[dict(n=l['n'], k=l['k'], s=l['s'], at=l['marks'], p=pack(l)) for l in lines]), open(OUT, 'w'), ensure_ascii=False, separators=(',', ':')); say(os.path.getsize(OUT), 'bytes')
