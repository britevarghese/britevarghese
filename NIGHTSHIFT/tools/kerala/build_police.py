# Kerala's police stations, from OpenStreetMap (amenity=police): the stations themselves, not the aid posts, check posts, camps, offices and quarters that carry the same tag; one for a place.
#   python tools/kerala/build_police.py kerala.osm.pbf public/assets/world/kerala/police.json      (needs osmium)
# Each: [x, z, name]: x = -east, z = north, metres, as everywhere in the game
import json, math, re, sys
import osmium
sys.path.insert(0, __file__.rsplit('/', 1)[0])
src = open(__file__.rsplit('/', 1)[0] + '/build_tiles.py').read()
ORIGIN = eval(re.search(r'^ORIGIN\s*=\s*(\([^)]*\))', src, re.M).group(1)); R_LON = eval(re.search(r'^R_LON\s*=\s*([\d.e+*/ ]+)', src, re.M).group(1)); R_LAT = eval(re.search(r'^R_LAT\s*=\s*([\d.e+*/ ]+)', src, re.M).group(1))
def xz(lon, lat): return (-(lon - ORIGIN[0]) * R_LON * math.cos(math.radians(lat)), (lat - ORIGIN[1]) * R_LAT)
NO = re.compile(r'\bpost\b|check|camp|office|\bsp\b|dysp|dsp|\bigp?\b|commissioner|jail|prison|shelter|quarter|excise|rto|barrack|ground|canteen|club|academy|training|college|museum(?! *police)|traffic|railway|coastal|airport|cyber|vigilance|crime|crpf|bsf|forest|outpost|aid|booth|armed|reserve|battalion|hospital|parade|control|help|pink|court|residence|store|pump|society|dog', re.I)
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.p = []
    def add(s, lon, lat, t):
        if t.get('amenity') == 'police': n = (t.get('name:en') or t.get('name') or '').strip(); s.p.append((*xz(lon, lat), n, bool(re.search('station|stn|പോലീസ്', n, re.I))))
    def node(s, n): s.add(n.location.lon, n.location.lat, n.tags)
    def way(s, w):
        if w.tags.get('amenity') != 'police': return
        P = [(n.location.lon, n.location.lat) for n in w.nodes if n.location.valid()]
        if P: s.add(sum(a for a, _ in P) / len(P), sum(b for _, b in P) / len(P), w.tags)
h = H(); h.apply_file(sys.argv[1], locations=True)
def tidy(n):
    m = re.match(r'police station[,\s-]*(.+)', n, re.I); n = (m.group(1) + ' Police Station') if m and len(m.group(1)) > 2 else n
    n = re.sub(r'\s+', ' ', n).strip(); n = re.sub(r'\bpolice stat\w*\b', 'Police Station', n, flags=re.I); return n if re.search('police', n, re.I) or not n else n + ' Police Station'
L = [p for p in h.p if not NO.search(p[2]) or re.search(r'^(?!.*(post|office|camp|traffic|railway|coastal|cyber)).*police station', p[2], re.I)]
L.sort(key=lambda p: (not p[3], not p[2])); out = []
for x, z, n, st in L:   # (a station's node, its building and its yard: one; an unnamed or unclear one only where there's no other near)
    if any(math.hypot(x - q[0], z - q[1]) < (1500 if st else 3500) for q in out): continue
    out.append([round(x, 1), round(z, 1), tidy(n)])
out.sort(); json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':')); print(len(h.p), 'tagged,', len(out), 'stations,', sum(1 for q in out if not q[2]), 'without a name')
D = sorted(min(math.hypot(a[0] - b[0], a[1] - b[1]) for b in out if b is not a) for a in out); print('to the next one: median %.1f km, nearest %.1f' % (D[len(D) // 2] / 1000, D[0] / 1000))
print('round Peravoor and Kannur:', ', '.join(f'{q[2]} ({q[0]:.0f},{q[1]:.0f})' for q in out if 40000 < q[0] < 115000 and 180000 < q[1] < 235000))
