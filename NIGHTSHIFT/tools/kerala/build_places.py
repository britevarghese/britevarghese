#!/usr/bin/env python3
# What stands where in Kerala's towns, from the map (OpenStreetMap): the places drawn there as buildings or areas, which build_tiles.py didn't read (it took only the ones drawn as dots: Peravoor had
# no bus stand, no taluk hospital, no post office) - schools, hospitals, police, places of worship, bus stands, post offices, government offices, fire stations, libraries, cinemas and malls,
# petrol pumps, auto stands, halls, wayside crosses -, by their names; the footpaths and footbridges with a name, and those that join them; and what each shop on the map sells. Not what small private shops are called: in this game shops get robbed, and those are somebody's. They have the game's names.
#
#   pip install osmium
#   python3 tools/kerala/build_places.py [kerala.osm.pbf]          (the same file as build_tiles.py's)     -> public/assets/world/kerala/places.json
#
# (f: { "tx_tz": "flags,name\te,n,e,n,...\n..." }: footpaths in decimetres of the tile; flags 1 a bridge, 2 steps)
# { v, p: { "tx_tz": "kind,e,n,name\n..." (a bus stand's name in Malayalam and in English, a | between) }, s: { "tx_tz": "trade,e,n,trade,e,n,..." } }: metres east and north of the tile's corner. Data (c) OpenStreetMap contributors, ODbL.
import collections, json, math, os, re, sys
import osmium
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PBF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.cache/osm/kerala.osm.pbf'); OUT = os.path.join(ROOT, 'public/assets/world/kerala/places.json')
ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; TILE = 2000
def en(lon, lat): return ((lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
FAITH = {'hindu': 1, 'christian': 2, 'muslim': 3}
AMENITY = {'bus_station': 10, 'fuel': 15, 'hospital': 6, 'school': 7, 'college': 7, 'university': 7, 'police': 8, 'post_office': 11, 'townhall': 12, 'courthouse': 12, 'veterinary': 12, 'fire_station': 13, 'cinema': 14, 'theatre': 14, 'library': 16, 'taxi': 17, 'community_centre': 18, 'conference_centre': 18, 'events_venue': 18}
OLD = {1, 2, 3, 6, 7, 8}   # (as dots these are in the tiles already)
# what a shop sells, by the game's own shop fronts (src/kerala/ShopSigns.js FRONTS)
FRONT = ['stores', 'bakery', 'medical', 'cloth', 'hotel', 'gold', 'mobile', 'hardware', 'tea', 'office', 'fancy', 'sacks', 'veg', 'tailor', 'studio', 'electric', 'shoes', 'books', 'wood', 'tyres', 'saloon', 'fish']
SELLS = dict(stores='convenience general grocery supermarket kiosk variety_store department_store dairy wholesale beverages', bakery='bakery pastry confectionery ice_cream', medical='chemist medical_supply optician herbalist', cloth='clothes boutique fabric fashion bag curtain', gold='jewelry watches', mobile='mobile_phone computer telecommunication',
             hardware='hardware doityourself paint tiles trade glaziery building_materials bathroom_furnishing', tea='tea coffee', office='travel_agency insurance estate_agent copyshop lottery', fancy='gift cosmetics beauty toys perfumery houseware party', sacks='agrarian farm garden_centre spices', veg='greengrocer', tailor='tailor sewing', studio='photo frame art music',
             electric='electronics electrical appliance hifi lighting', shoes='shoes', books='stationery books newsagent', wood='furniture carpet interior_decoration', tyres='tyres car_repair motorcycle_repair car_parts bicycle', saloon='hairdresser', fish='seafood butcher')
TRADE = {k: FRONT.index(f) for f, L in SELLS.items() for k in L.split()}; EATS = {'restaurant': 'hotel', 'fast_food': 'hotel', 'cafe': 'tea', 'pharmacy': 'medical', 'bank': 'office', 'internet_cafe': 'office'}

tidy = lambda s: re.sub(r'\s+', ' ', re.sub(r'[\n\t|]', ' ', s)).replace(' ,', ',').strip(' ,.-')[:80]
def name_of(t):
    if t.get('amenity') == 'bus_station': return tidy(t.get('name:ml') or '') + '|' + tidy(t.get('name:en') or t.get('name') or '')   # (both, for its board)
    s = t.get('name:en') or t.get('name') or t.get('name:ml') or ''
    return tidy(s)

class Read(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.P = []; s.S = []; s.F = []
    def take(s, t, lon, lat, way):
        a = t.get('amenity'); k = FAITH.get(t.get('religion')) if a == 'place_of_worship' else AMENITY.get(a)
        if t.get('historic') in ('wayside_cross', 'wayside_shrine') and t.get('religion', 'christian') == 'christian': k = 19
        if t.get('shop') == 'mall' and re.search(r'mall|centre|center|complex|plaza|arcade|cinem|tower|മാൾ|കോംപ്ലക്സ്', name_of(t), re.I): k = 14
        if not k and t.get('office') == 'government': k = 12
        if not k and way: k = {'school': 7, 'hospital': 6, 'fire_station': 13}.get(t.get('building')) if t.get('name') else None
        n = name_of(t)
        # (many a "bus station" on the map is only the stop at a junction: those named so, and the dots that don't say they're a stand)
        if k == 10 and (re.search(r'stop|shelter|waiting|സ്റ്റോപ്പ്|കാത്തിരിപ്പ്', n, re.I) or not way and not re.search(r'stand|satnd|station|ksrtc|depot|terminal|transport|സ്റ്റാ', n, re.I)): k = None
        if k and not (k in OLD and not way) and (n or k in (10, 11, 13, 15, 16, 17, 19)): s.P.append((k, *en(lon, lat), n, way))
        if k and k in OLD and not way: s.P.append((-k, *en(lon, lat), n, way))   # (there already: only so that the same place isn't there twice)
        q = t.get('shop'); f = TRADE.get(q) if q else FRONT.index(EATS[a]) if a in EATS else None
        if f is not None: s.S.append((f, *en(lon, lat)))
    def node(s, n):
        if len(n.tags) and ('amenity' in n.tags or 'shop' in n.tags or 'office' in n.tags or 'historic' in n.tags): s.take(n.tags, n.location.lon, n.location.lat, False)
    def way(s, w):
        t = w.tags
        if t.get('highway') in ('path', 'footway', 'steps', 'bridleway') and not t.get('footway') and t.get('indoor') != 'yes' and t.get('tunnel') in (None, 'no'):
            L = [en(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if len(L) > 1: s.F.append(((1 if t.get('bridge') not in (None, 'no') else 0) | (2 if t['highway'] == 'steps' else 0), tidy(t.get('name:en') or t.get('name') or ''), L, (w.nodes[0].ref, w.nodes[-1].ref)))
            return
        if not len(t) or not ('historic' in t or 'amenity' in t or 'shop' in t or 'office' in t or t.get('building') in ('school', 'hospital', 'fire_station')): return
        L = [(n.lon, n.lat) for n in w.nodes if n.location.valid()]
        if L: s.take(t, (min(a for a, _ in L) + max(a for a, _ in L)) / 2, (min(b for _, b in L) + max(b for _, b in L)) / 2, True)

r = Read(); r.apply_file(PBF, locations=True); print(len(r.P), 'places,', len(r.S), 'shops read')
# (one place often stands there twice, as a dot and as a building, or a school as each of its blocks)
near = {1: 45, 2: 45, 3: 45, 6: 70, 7: 110, 8: 70, 10: 60, 11: 60, 12: 25, 13: 80, 14: 50, 15: 45, 16: 40, 17: 30, 18: 45, 19: 20}; plain = lambda s: re.sub(r'[^a-z\u0d00-\u0d7f]', '', s.lower()); grid = collections.defaultdict(list); kept = []
for k, e, n, nm, way in sorted(r.P, key=lambda q: (q[0] > 0, not q[3], not q[4])):
    a = abs(k); c = (math.floor(e / 250), math.floor(n / 250)); twin = False
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for a2, e2, n2, nm2 in grid[(c[0] + i, c[1] + j)]:
                if a2 == a and (d := math.hypot(e - e2, n - n2)) < 220 and (d < near[a] and not (a == 12 and nm and nm2 and d > 14 and plain(nm) != plain(nm2)) or nm and plain(nm) == plain(nm2)): twin = True
    if twin: continue
    grid[c].append((a, e, n, nm))
    if k > 0: kept.append((k, e, n, nm))
tiles = {'_'.join(map(str, q)) if isinstance(q, (list, tuple)) else q for q in ()}
P = collections.defaultdict(list); S = collections.defaultdict(list); cnt = collections.Counter()
for k, e, n, nm in sorted(kept, key=lambda q: (q[1], q[2])):
    tx, tz = math.floor(e / TILE), math.floor(n / TILE); P[f'{tx}_{tz}'].append(f'{k},{round(e - tx * TILE)},{round(n - tz * TILE)},{nm}'); cnt[k] += 1
seen = set()
for f, e, n in r.S:
    tx, tz = math.floor(e / TILE), math.floor(n / TILE); q = (f, round(e / 4), round(n / 4))
    if q in seen: continue
    seen.add(q); S[f'{tx}_{tz}'] += [f, round(e - tx * TILE), round(n - tz * TILE)]
# (which footpaths: those with a name or over a bridge, and the ones that go on from an end of theirs)
ends = collections.Counter(); [ends.update(q[3]) for q in r.F if q[0] & 1 or q[1]]; F = collections.defaultdict(list); nf = 0
def cut(L):   # a line cut at the tiles' edges: [(tx, tz, points)]
    out, cur, at = [], [L[0]], None
    for a, b in zip(L, L[1:]):
        ts = sorted({0.0, 1.0} | {t for k in (0, 1) if a[k] != b[k] for g in range(math.floor(min(a[k], b[k]) / TILE) + 1, math.floor(max(a[k], b[k]) / TILE) + 1) for t in [(g * TILE - a[k]) / (b[k] - a[k])] if 0 < t < 1})
        for t0, t1 in zip(ts, ts[1:]):
            p, q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)]; m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); T = (math.floor(m[0] / TILE), math.floor(m[1] / TILE))
            if at is None: at = T
            if T != at: out.append((*at, cur)); cur = [p]; at = T
            cur.append(q)
    out.append((*at, cur)); return out
for fl, nm, L, e2 in r.F:
    if not (fl & 1 or nm or any(ends[q] for q in e2)): continue
    for tx, tz, C in cut(L):
        if sum(math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(C, C[1:])) < 3: continue
        F[f'{tx}_{tz}'].append(f"{fl},{nm}\t" + ','.join(f'{round((x - tx * TILE) * 10)},{round((y - tz * TILE) * 10)}' for x, y in C)); nf += 1
json.dump({'v': 1, 'f': {k: '\n'.join(v) for k, v in F.items()}, 'p': {k: '\n'.join(v) for k, v in P.items()}, 's': {k: ','.join(map(str, v)) for k, v in S.items()}}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(nf, 'pieces of footpath'); print(dict(cnt), len(seen), 'shops;', round(os.path.getsize(OUT) / 1e6, 2), 'MB'); print(P['-30_106'])
