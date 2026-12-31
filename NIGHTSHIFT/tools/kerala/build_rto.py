"""The RTO offices of Kerala, as OpenStreetMap has them (places.json), each with the nearest real ground big enough for the driving test (grounds.json): src/places/RtoOffices.js

  python3 -I tools/kerala/build_rto.py
"""
import json, math, os, re
here = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(here, '../../public/assets/world/kerala/'); P = json.load(open(W + 'places.json')); G = json.load(open(W + 'grounds.json'))['t']
pat = re.compile(r'\bJ?R\.?\s?T\.?\s?O\b|motor vehicles?\b|(regional|road|sub|subregional) (transport|tranceport) office', re.I); L = []
def tiles(o):
    for k, v in o.items():
        if isinstance(v, str) and re.match(r'^-?\d+_-?\d+$', k): yield k, v
        elif isinstance(v, dict): yield from tiles(v)
towns = [(p[1], -p[3], p[4]) for p in json.load(open(W + 'index.json'))['places'] if p[0] in ('town', 'city')]
for k, v in tiles(P):
    tx, tz = map(int, k.split('_'))
    for l in v.split('\n'):
        q = l.split(',', 3)
        if len(q) < 4 or q[0] != '12' or not (pat.search(q[3]) or q[3] == 'Kannur Civil Station') or re.search(r'ksrtc|district transport|check ?post|old rto|enforcement', q[3], re.I): continue   # (Kannur's is in the Civil Station)
        x, z = -(tx * 2000 + int(q[1])), tz * 2000 + int(q[2]); t = min(towns, key=lambda t: math.hypot(t[1] - x, t[2] - z)); L.append((x, z, t[0]))
gr = [g for v in G.values() for g in v if g[0] == 0 and min(g[4], g[5]) > 15 and max(g[4], g[5]) > 26]; out = []
for x, z, t in sorted(L, key=lambda o: -o[1]):
    if any(math.hypot(x - o[1], z - o[2]) < 1500 for o in out): continue
    g = min(gr, key=lambda g: math.hypot(g[1] - x, g[2] - z)); d = math.hypot(g[1] - x, g[2] - z)
    if d > 14000: g = None
    out.append([t, x, z] + ([round(g[1], 1), round(g[2], 1), round(g[3] + (0 if g[4] >= g[5] else math.pi / 2), 3), g[6] or ''] if g else []))
open(os.path.join(here, '../../src/places/RtoOffices.js'), 'w').write("// Kerala's RTO offices (OpenStreetMap), each with the ground its driving tests are held on: [town, x, z, the ground's x, z, which way it lies, its name] (tools/kerala/build_rto.py)\nexport const RTO = " + json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n  [') + ';\n'); print(len(out), 'offices,', sum(len(o) > 3 for o in out), 'with a ground')
for o in out[:9]: print(o, round(math.hypot(o[3] - o[1], o[4] - o[2])) if len(o) > 3 else '')
