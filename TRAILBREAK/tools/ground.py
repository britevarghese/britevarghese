#!/usr/bin/env python3
"""Download the ground textures (CC0 photo scans from Poly Haven and ambientCG) and pack them for the game.

usage: python3 -I tools/ground.py <download dir> public/assets/ground [map ...]   (all maps without names)

For each source this writes two WebP files, named after it:
  <id>_c.webp  colour (albedo), 1024 x 1024
  <id>_d.webp  data: three 512 x 512 greyscale panels side by side: the normal's x, its y (OpenGL convention: +y
               is up the picture) and the height (stretched to the full 0..255 range)
and for each map a manifest <map>.json: its layers in order (the shader's layer numbers), with each one's files,
how many metres one copy of the texture covers, its roughness and its average colour (linear RGB, the colour the
terrain shows from far away), and a colour gain where the map wants its scan darker or lighter than photographed.
Greyscale panels keep the data out of WebP's half-resolution colour channels.
Needs numpy and Pillow.
"""
import io, json, os, sys, urllib.request, zipfile
import numpy as np
from PIL import Image

# name, source, id, metres per copy, roughness[, options: 'far' the colour from far away (linear RGB) when it isn't the
# texture's, 'gain' a colour gain (render/Ground.js has each ground's usual one)]
MAPS = {
    'ashwood': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'ambientcg', 'Ground076', 2.2, 0.92),
        ('dirt', 'polyhaven', 'rocky_trail', 2.0, 0.9),
        ('gravel', 'polyhaven', 'rock_ground', 1.5, 0.88),
        ('rock', 'ambientcg', 'Rock028', 5.0, 0.8),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('snow', 'polyhaven', 'snow_02', 2.5, 0.7),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
    'kerala': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'polyhaven', 'brown_mud_leaves_01', 2.4, 0.9),
        ('dirt', 'polyhaven', 'red_laterite_soil_stones', 2.0, 0.88, {'gain': [1.75, 1.75, 1.35]}),
        ('gravel', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
        ('rock', 'polyhaven', 'rock_surface', 4.0, 0.78),
        # (wet: darker than the dry scan)
        ('mud', 'polyhaven', 'red_dirt_mud_01', 1.5, 0.45, {'gain': [0.55, 0.5, 0.5]}),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
        ('road', 'polyhaven', 'road_damaged', 3.0, 0.8),
        # the soil between the tea rows; from far away, the bushes' green
        ('tea', 'polyhaven', 'brown_mud_leaves_01', 2.4, 0.9, {'far': [0.06, 0.15, 0.03]}),
    ],
    # the Konkan Coast: Kerala's grounds (red laterite, the same grass and sand), and clean tarmac on its roads
    'coast': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'polyhaven', 'brown_mud_leaves_01', 2.4, 0.9),
        ('dirt', 'polyhaven', 'red_laterite_soil_stones', 2.0, 0.88, {'gain': [1.75, 1.75, 1.35]}),
        ('gravel', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
        ('rock', 'polyhaven', 'rock_surface', 4.0, 0.78),
        ('mud', 'polyhaven', 'red_dirt_mud_01', 1.5, 0.45, {'gain': [0.55, 0.5, 0.5]}),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
        ('road', 'polyhaven', 'clean_asphalt', 2.1, 0.86),
    ],
    # Lalghati Canyon: red sandstone (the beds of its walls drawn by the terrain shader, its strata coloured by the
    # map's tint), cracked red earth on its tracks, red sand, the coast's red mud, grass and stones
    'canyon': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'polyhaven', 'brown_mud_leaves_01', 2.4, 0.9),
        ('dirt', 'polyhaven', 'cracked_red_ground', 2.0, 0.9),
        ('gravel', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
        # (a pale, sunlit scan: toned down to the sandstone's own orange, the strata's colours over it from the tint)
        ('rock', 'polyhaven', 'sandstone_cracks', 5.0, 0.8, {'gain': [0.78, 0.72, 0.7]}),
        ('mud', 'polyhaven', 'red_dirt_mud_01', 1.5, 0.45, {'gain': [0.55, 0.5, 0.5]}),
        ('sand', 'polyhaven', 'red_sand', 3.0, 0.92),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
    # the frozen north (world/maps/frost.js): wind-packed snow, lake ice, black rock; snow lying thin on moss and litter
    'arctic': [
        ('grass', 'ambientcg', 'Snow015', 2.6, 0.92),
        ('forest', 'ambientcg', 'Snow012', 2.4, 0.92),
        ('dirt', 'polyhaven', 'rocky_trail', 2.0, 0.9),
        ('gravel', 'polyhaven', 'rock_ground', 1.5, 0.88),
        ('rock', 'polyhaven', 'dark_rock', 5.0, 0.8, {'gain': [1.9, 1.9, 1.95]}),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('snow', 'ambientcg', 'Snow010A', 3.4, 0.82, {'gain': [1.03, 0.94, 0.89]}),
        ('ice', 'ambientcg', 'Ice003', 7.0, 0.16, {'gain': [1.5, 1.75, 1.95]}),
        ('road', 'polyhaven', 'asphalt_snow', 3.0, 0.85),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
    # the desert (world/maps/dunes.js): rippled sand, a gravel plain, cracked playa clay, bedded rock
    'desert': [
        ('grass', 'ambientcg', 'Ground102', 3.0, 0.95),
        ('forest', 'ambientcg', 'Ground079S', 1.8, 0.95),
        ('dirt', 'polyhaven', 'mud_cracked_dry_03', 2.6, 0.9),
        ('gravel', 'polyhaven', 'dry_ground_rocks', 2.4, 0.92),
        ('rock', 'polyhaven', 'dry_riverbed_rock', 4.0, 0.85, {'gain': [1.7, 1.45, 1.2]}),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'ambientcg', 'Ground080', 3.2, 0.95),
        ('pebbles', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
    ],
    # the rainforest (world/maps/jungle.js): leaf litter over dark earth, moss on the rock
    'jungle': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'polyhaven', 'leaves_forest_ground', 2.2, 0.92, {'gain': [0.62, 0.56, 0.48]}),
        ('dirt', 'polyhaven', 'brown_mud_leaves_01', 2.4, 0.9),
        ('gravel', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
        ('rock', 'polyhaven', 'mossy_rock', 4.0, 0.88),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
    # the high pass (world/maps/norbu.js): turf burnt brown by the cold, scree, grey shattered rock, old snow and ice
    'himal': [
        ('grass', 'polyhaven', 'withered_grass', 2.6, 0.95, {'gain': [0.92, 0.95, 0.72]}),
        ('forest', 'polyhaven', 'grass_path_2', 2.4, 0.94),
        ('dirt', 'polyhaven', 'rocks_ground_08', 2.4, 0.92),
        ('gravel', 'polyhaven', 'rocks_ground_09', 2.2, 0.9),
        ('rock', 'ambientcg', 'Rock030', 5.0, 0.86),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('snow', 'ambientcg', 'Snow010A', 3.4, 0.82, {'gain': [1.03, 0.94, 0.89]}),
        ('ice', 'ambientcg', 'Ice003', 7.0, 0.16, {'gain': [1.5, 1.75, 1.95]}),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
    # the volcano (world/maps/cinder.js): moss, clinker, black ash, lava rock
    'volcano': [
        ('grass', 'ambientcg', 'Ground037', 2.4, 0.95, {'gain': [0.8, 0.85, 0.7]}),
        ('forest', 'polyhaven', 'burned_ground_01', 2.6, 0.95),
        ('dirt', 'ambientcg', 'Gravel040', 2.2, 0.94, {'gain': [0.5, 0.48, 0.5]}),
        ('gravel', 'polyhaven', 'gravel_stones', 1.8, 0.92, {'gain': [0.72, 0.7, 0.72]}),
        ('rock', 'polyhaven', 'dark_rock_02', 5.0, 0.86, {'gain': [1.0, 1.12, 1.35]}),
        ('mud', 'polyhaven', 'brown_mud_02', 2.4, 0.5),
        ('sand', 'polyhaven', 'moon_01', 3.6, 0.97, {'gain': [0.2, 0.21, 0.228]}),
        ('snow', 'polyhaven', 'snow_02', 2.5, 0.7),
        ('pebbles', 'polyhaven', 'gravel_stones', 1.8, 0.8),
    ],
    # the tide's country (world/maps/slackwater.js): grey estuary mud, damp sand, shell, dark leaf mud under the mangroves
    'tidal': [
        ('grass', 'ambientcg', 'Grass004', 2.4, 0.95),
        ('forest', 'polyhaven', 'mud_forest', 2.2, 0.8),
        ('dirt', 'polyhaven', 'damp_sand', 2.4, 0.9, {'gain': [0.95, 1.0, 1.05]}),
        ('gravel', 'polyhaven', 'low_tide_rocks', 2.2, 0.8),
        ('rock', 'polyhaven', 'seaside_rock', 4.0, 0.7),
        ('mud', 'polyhaven', 'brown_mud', 2.4, 0.42, {'gain': [1.12, 1.16, 1.2]}),
        ('sand', 'polyhaven', 'damp_beach_sand', 3.4, 0.86),
        ('pebbles', 'polyhaven', 'low_tide_rocks', 2.2, 0.72),
    ],
    # the pit (world/maps/goliath.js): iron-red earth, blasted rock, dust
    'mine': [
        ('grass', 'polyhaven', 'withered_grass', 2.6, 0.95),
        ('forest', 'ambientcg', 'Ground103', 2.6, 0.95),
        ('dirt', 'ambientcg', 'Ground067', 2.6, 0.93),
        ('gravel', 'polyhaven', 'rocks_ground_08', 2.4, 0.92, {'gain': [1.05, 0.8, 0.66]}),
        ('rock', 'polyhaven', 'tiger_rock', 5.0, 0.86),
        ('mud', 'polyhaven', 'red_dirt_mud_01', 1.5, 0.45, {'gain': [0.7, 0.62, 0.6]}),
        ('sand', 'polyhaven', 'gravelly_sand', 3.0, 0.95),
        ('pebbles', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
    ],
    # the plains (world/maps/ngurumo.js): straw, orange earth, black cotton soil, river sand, granite kopjes
    'savanna': [
        ('grass', 'polyhaven', 'withered_grass', 2.6, 0.95, {'gain': [1.12, 1.0, 0.7]}),
        ('forest', 'ambientcg', 'Ground071', 2.2, 0.94),
        ('dirt', 'ambientcg', 'Ground067', 2.6, 0.93),
        ('gravel', 'ambientcg', 'Ground062S', 2.0, 0.93),
        ('rock', 'polyhaven', 'rock_2', 4.6, 0.88),
        ('mud', 'polyhaven', 'brown_mud_02', 2.4, 0.45),
        ('sand', 'polyhaven', 'gravelly_sand', 3.0, 0.95, {'gain': [1.25, 1.2, 1.12]}),
        ('pebbles', 'polyhaven', 'river_small_rocks', 2.9, 0.85),
    ],
    # the crawling valley (world/maps/inchworm.js): pale granite and what it crumbles into, pine litter, a creek
    'granite': [
        ('grass', 'polyhaven', 'grass_path_2', 2.4, 0.95),
        ('forest', 'ambientcg', 'Ground023', 2.2, 0.93),
        ('dirt', 'ambientcg', 'Ground103', 2.6, 0.94),
        ('gravel', 'polyhaven', 'sandy_gravel', 2.0, 0.93, {'gain': [0.86, 0.82, 0.76]}),
        ('rock', 'polyhaven', 'rock_boulder_dry', 4.6, 0.84, {'gain': [0.92, 0.9, 0.86]}),
        ('mud', 'polyhaven', 'brown_mud_03', 2.4, 0.5),
        ('sand', 'polyhaven', 'coast_sand_01', 4.0, 0.92),
        ('pebbles', 'polyhaven', 'ganges_river_pebbles', 2.16, 0.72),
    ],
}
# (and to every map its rock's faces, laid from the side on what is steep, render/Terrain.js gFace: a cliff of broken blocks and
# one of tall slabs, made even about one grey, so that the rock's colour is the map's and the cracks the photograph's)
for _layers in MAPS.values():
    _layers += [('cliff', 'polyhaven', 'marble_cliff_06', 8.14, 0.9, {'even': 0.3}), ('crag', 'polyhaven', 'marble_cliff_01', 4.3, 0.9, {'even': 0.3})]
COLOR, DATA = 1024, 512
GREY = 0.36


def fetch(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 0:
        return dst
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (asset fetcher)'})
    with urllib.request.urlopen(req, timeout=180) as r, open(dst + '.part', 'wb') as f:
        f.write(r.read())
    os.replace(dst + '.part', dst)
    return dst


def download(dl, source, sid):
    """Paths of the colour, OpenGL normal and height maps of one source."""
    d = os.path.join(dl, sid)
    os.makedirs(d, exist_ok=True)
    if source == 'polyhaven':
        with urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{sid}', headers={'User-Agent': 'Mozilla/5.0 (asset fetcher)'}), timeout=60) as r:
            files = json.load(r)
        out = []
        for key, name in (('Diffuse', 'color'), ('nor_gl', 'normal'), ('Displacement', 'height')):
            url = files[key]['2k']['jpg']['url'] if 'jpg' in files[key]['2k'] else files[key]['2k']['png']['url']
            out.append(fetch(url, os.path.join(d, name + os.path.splitext(url)[1])))
        return out
    if source == 'ambientcg':
        z = fetch(f'https://ambientcg.com/get?file={sid}_1K-JPG.zip', os.path.join(d, 'src.zip'))
        with zipfile.ZipFile(z) as zf:
            names = zf.namelist()
            out = []
            for suffix in ('_Color.jpg', '_NormalGL.jpg', '_Displacement.jpg'):
                n = next(x for x in names if x.endswith(suffix))
                p = os.path.join(d, os.path.basename(n))
                with zf.open(n) as src, open(p, 'wb') as f:
                    f.write(src.read())
                out.append(p)
            return out
    raise ValueError(source)


def to_linear(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def evened(im, own):
    """A picture about one middle grey (linear GREY): its light and dark, `own` of its hue, no broad patches of either."""
    c = to_linear(np.asarray(im, np.float64)); L = c @ [0.2126, 0.7152, 0.0722]
    broad = np.asarray(Image.fromarray((np.clip(L, 0, 1) * 255).astype('uint8')).resize((4, 4), Image.BOX).resize(im.size, Image.BICUBIC), np.float64) / 255
    hue = c / np.maximum(L, 1e-4)[..., None]; hue /= hue.mean((0, 1))
    g = GREY * L / np.maximum(broad * 0.6 + L.mean() * 0.4, 0.02); g = np.clip(g * GREY / g.mean(), 0, 1)[..., None] * (1 + (np.clip(hue, 0.5, 1.8) - 1) * own)
    g = np.clip(g, 0, 1); return Image.fromarray((np.where(g <= 0.0031308, g * 12.92, 1.055 * g ** (1 / 2.4) - 0.055) * 255).round().astype('uint8'))


def pack(paths, out_dir, sid, even=None):
    color, normal, height = paths
    im = Image.open(color).convert('RGB').resize((COLOR, COLOR), Image.LANCZOS)
    if even is not None: im = evened(im, even)
    im.save(os.path.join(out_dir, f'{sid.lower()}_c.webp'), 'WEBP', quality=84, method=6)
    avg = to_linear(np.asarray(im, np.float64)).reshape(-1, 3).mean(0)
    n = np.asarray(Image.open(normal).convert('RGB').resize((DATA, DATA), Image.LANCZOS), np.float64)
    h = np.asarray(Image.open(height).convert('F').resize((DATA, DATA), Image.LANCZOS), np.float64)
    lo, hi = np.percentile(h, 1), np.percentile(h, 99)
    h = np.clip((h - lo) / max(1e-6, hi - lo), 0, 1) * 255
    strip = np.concatenate([n[..., 0], n[..., 1], h], axis=1)
    Image.fromarray(np.clip(np.round(strip), 0, 255).astype(np.uint8), 'L').save(os.path.join(out_dir, f'{sid.lower()}_d.webp'), 'WEBP', quality=90, method=6)
    return [round(float(v), 5) for v in avg]


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    dl, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(dl, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)
    for name, layers in MAPS.items():
        if sys.argv[3:] and name not in sys.argv[3:]:
            continue
        manifest = {'layers': []}
        for layer, source, sid, size, rough, *opts in layers:
            opts = opts[0] if opts else {}
            print(name, layer, source, sid, flush=True)
            avg = pack(download(dl, source, sid), out_dir, sid, opts.get('even'))
            entry = {'name': layer, 'color': f'{sid.lower()}_c.webp', 'data': f'{sid.lower()}_d.webp',
                     'size': size, 'rough': rough, 'avg': opts.get('far', avg), 'source': f'{source}:{sid}'}
            if 'gain' in opts:
                entry['gain'] = opts['gain']
            manifest['layers'].append(entry)
        with open(os.path.join(out_dir, f'{name}.json'), 'w') as f:
            json.dump(manifest, f, indent=1)


if __name__ == '__main__':
    main()
