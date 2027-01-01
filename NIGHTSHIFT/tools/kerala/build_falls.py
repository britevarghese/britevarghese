# Kerala's waterfalls, from OpenStreetMap (waterway=waterfall): the raw list, which build_falls.mjs then sets into the game's own map (which way the stream runs there, how far the land drops).
#   python tools/kerala/build_falls.py kerala.osm.pbf falls.raw.json      (needs osmium)
#   node tools/kerala/build_falls.mjs falls.raw.json
import json, math, re, sys
import osmium
src = open(__file__.rsplit('/', 1)[0] + '/build_tiles.py').read(); g = lambda n: eval(re.search(r'^' + n + r'\s*=\s*(\([^)]*\)|[\d.e+*/ ]+)', src, re.M).group(1)); O, R_LON, R_LAT = g('ORIGIN'), g('R_LON'), g('R_LAT'); out = []
class H(osmium.SimpleHandler):
    def node(s, n):
        t = n.tags
        if 'waterfall' not in (t.get('waterway'), t.get('natural')): return
        lon, lat = n.location.lon, n.location.lat; out.append([round(-(lon - O[0]) * R_LON * math.cos(math.radians(lat)), 1), round((lat - O[1]) * R_LAT, 1), (t.get('name:en') or t.get('name') or '').strip(), (t.get('name:ml') or '').strip(), t.get('height') or ''])
H().apply_file(sys.argv[1]); json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False); print(len(out), 'waterfalls')
