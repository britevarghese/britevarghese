# How high Kerala's buildings are, measured. OpenStreetMap knows the height or the floors of one in a hundred of them; build_tiles.py gives the rest a height by what kind they are, and a town of
# one and two floors stood there with three to six. This puts in what satellites have measured: Google's Open Buildings 2.5D Temporal (https://sites.research.google/gr/open-buildings/temporal/,
# CC BY 4.0), the year 2023, a height every half metre, about four metres fine.
#   python build_heights.py measure CACHE [--jobs 2] [--at lon,lat]     each building's heights out of the pictures (2 m), into CACHE/*.npz: about 380 pictures, a few seconds each
#   python build_heights.py compare CACHE                               against the buildings whose floors or height the map does know (apply learns from it)
#   python build_heights.py apply CACHE                                 into the tiles (public/assets/world/kerala/t/*.bin): only the guessed ones, what the map knows stays
# Needs numpy, rasterio, pyproj. After build_tiles.py; edge_bridges.mjs before or after it.
import glob, json, math, os, sys, time, urllib.request
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); T = os.path.join(ROOT, 'public/assets/world/kerala/t'); TILE = 2000.0; ORIGIN = (76.2786, 9.9816); R_LAT = 110574.0; R_LON = 111320.0; UNIT = 0.2; GRID = 33
GUESS = {65, 70, 180, 100, 80, 90, 140, 120, 160, 35, 40, 30}   # build_tiles.py's BLD_H, in decimetres: none of them is what floors come to there (floors * 3.3 + 1 m)
BUCKET = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'


def walk(u8):
    """a tile's bytes (KLT1): where its buildings begin and end, and each one: kind, height (dm), where that stands in the bytes, its ring in metres"""
    o = 0

    def uv():
        nonlocal o
        v = sh = 0
        while True:
            b = u8[o]; o += 1; v |= (b & 0x7f) << sh; sh += 7
            if not b & 0x80: return v

    def sv():
        v = uv(); return -(v + 1) // 2 if v & 1 else v // 2
    assert bytes(u8[:4]) == b'KLT1'; o = 4; tx, tz = sv(), sv(); sv(); o += GRID * GRID * 2
    for _ in range(uv()): n = uv(); o += n
    for _ in range(uv()):
        for _ in range(7): uv()
        for _ in range(uv() * 2): uv()
    L = []
    for _ in range(uv()):
        k = uv(); a = o; h = uv(); b = o; n = uv(); R = np.empty((n, 2)); x = y = 0
        for i in range(n): x += sv(); y += sv(); R[i] = x, y
        L.append((k, h, a, b, R * UNIT))
    return tx, tz, L


def lonlat(e, n):
    lat = ORIGIN[1] + n / R_LAT; return ORIGIN[0] + e / (R_LON * np.cos(np.radians(lat))), lat


def pictures(cache):
    f = os.path.join(cache, 'pictures.json')
    if not os.path.exists(f):
        L = []
        for m in ('39', '3b'):
            d = json.load(urllib.request.urlopen(BUCKET + 'manifests/%s_EPSG_32643_2023_06_30.json' % m, timeout=120)); pre = d['uriPrefix'].replace('gs://open-buildings-temporal-data/v1/', '')
            for t in d['tilesets']:
                for s in t['sources']: a = s['affineTransform']; L.append([pre + s['uris'][0], a['translateX'], a['translateY'], s['dimensions']['width'] * 0.5, s['dimensions']['height'] * 0.5])
        json.dump(L, open(f, 'w'))
    return json.load(open(f))


def one(job):
    """one picture: every building whose middle is in it. Out: tile, number in it, and of the heights inside its walls the middle one, the 75th, the 90th in a hundred; how sure it is a building stands there; how many dots"""
    import rasterio
    from rasterio.env import Env
    from rasterio.features import rasterize
    import pyproj
    (name, x0, y1, w, h), cache = job; out = os.path.join(cache, os.path.basename(name)[:-4] + '.npz')
    if os.path.exists(out): return 0
    to = pyproj.Transformer.from_crs(4326, 32643, always_xy=True); back = pyproj.Transformer.from_crs(32643, 4326, always_xy=True); C = np.array([back.transform(x, y) for x in (x0, x0 + w / 2, x0 + w) for y in (y1, y1 - h / 2, y1 - h)])
    n = (C[:, 1] - ORIGIN[1]) * R_LAT; e = (C[:, 0] - ORIGIN[0]) * R_LON * np.cos(np.radians(C[:, 1])); S, I = [], []
    for tx in range(int(math.floor(e.min() / TILE)), int(math.floor(e.max() / TILE)) + 1):
        for tz in range(int(math.floor(n.min() / TILE)), int(math.floor(n.max() / TILE)) + 1):
            f = os.path.join(T, '%d_%d.bin' % (tx, tz))
            if not os.path.exists(f): continue
            _, _, L = walk(open(f, 'rb').read())
            for i, (k, ht, a, b, R) in enumerate(L):
                if len(R) < 3: continue
                X, Y = to.transform(*lonlat(R[:, 0] + tx * TILE, R[:, 1] + tz * TILE)); cx, cy = X.mean(), Y.mean()
                if x0 <= cx < x0 + w and y1 - h < cy <= y1: S.append({'type': 'Polygon', 'coordinates': [list(zip(X, Y)) + [(X[0], Y[0])]]}); I.append((tx, tz, i))
    if not S: np.savez(out, I=np.zeros((0, 3), 'i4'), V=np.zeros((0, 5), 'f4')); return 0
    N = int(w / 2)
    for a in range(5):
        try:
            with Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_TIMEOUT='60', GDAL_CACHEMAX=256):
                with rasterio.open('/vsicurl/' + BUCKET + name) as d: H = d.read(2, out_shape=(N, N)); P = d.read(3, out_shape=(N, N))
            break
        except Exception as x:
            if a == 4: print('  not read:', name, str(x)[:120], flush=True); return -1
            time.sleep(4 * (a + 1))
    A = rasterio.transform.from_origin(x0, y1, w / N, h / N); lab = rasterize(((s, i + 1) for i, s in enumerate(S)), out_shape=(N, N), transform=A, dtype='int32'); r, c0 = np.nonzero(lab); g = lab[r, c0]; np.maximum(H, 0, out=H); np.maximum(P, 0, out=P)
    # (the satellites' picture lies some metres beside the map: four to the north at Kannur. Found for each tile by itself: where most buildings are seen under the map's outlines)
    Q = np.array(I); tid = (Q[:, 0] * 100003 + Q[:, 1])[g - 1]; dx = np.zeros(len(g), 'i4'); dy = np.zeros(len(g), 'i4'); W = [(a, b) for a in range(-5, 6) for b in range(-5, 6)]; rng = np.random.default_rng(1)

    def best(m, base=None):
        if len(m) > 15000: m = rng.choice(m, 15000, replace=False)
        s = {(a, b): float(P[np.clip(r[m] + a, 0, N - 1), np.clip(c0[m] + b, 0, N - 1)].mean()) - 0.0015 * math.hypot(a, b) for a, b in W}; k = max(s, key=s.get); return base if base is not None and s[k] < s[base] + 0.006 else k
    whole = best(np.arange(len(g))); moved = []
    for t in np.unique(tid): m = np.flatnonzero(tid == t); k = best(m, whole) if len(m) > 1500 else whole; dy[m], dx[m] = k; moved.append(k)
    v = H[np.clip(r + dy, 0, N - 1), np.clip(c0 + dx, 0, N - 1)]; p = P[np.clip(r + dy, 0, N - 1), np.clip(c0 + dx, 0, N - 1)]
    o = np.lexsort((v, g)); g, v = g[o], v[o]; p = p[o]; b = np.searchsorted(g, np.arange(1, len(S) + 1)); c = np.searchsorted(g, np.arange(1, len(S) + 1), side='right'); V = np.zeros((len(S), 5), 'f4'); m = c > b; q = lambda u: v[np.minimum(b + ((c - b - 1) * u).astype(int), len(v) - 1)]
    V[m, 0] = q(0.5)[m]; V[m, 1] = q(0.75)[m]; V[m, 2] = q(0.9)[m]; s = np.concatenate([[0], np.cumsum(p)]); V[m, 3] = ((s[c] - s[b]) / np.maximum(c - b, 1))[m]; V[:, 4] = c - b
    np.savez(out, I=np.array(I, 'i4'), V=V, moved=np.array([whole] + moved, 'i4') * 2); return len(S)


def measure(cache, jobs, at):
    import pyproj
    from multiprocessing import Pool
    os.makedirs(cache, exist_ok=True); to = pyproj.Transformer.from_crs(4326, 32643, always_xy=True); K = [tuple(map(int, os.path.basename(f)[:-4].split('_'))) for f in glob.glob(T + '/*.bin')]; M = np.array([((a + 0.5) * TILE, (b + 0.5) * TILE) for a, b in K]); X, Y = to.transform(*lonlat(M[:, 0], M[:, 1])); L = []
    for q in pictures(cache):
        _, x0, y1, w, h = q
        if at is not None:
            x, y = to.transform(*at)
            if not (x0 <= x < x0 + w and y1 - h < y <= y1): continue
        elif not ((X > x0 - 1500) & (X < x0 + w + 1500) & (Y > y1 - h - 1500) & (Y < y1 + 1500)).any(): continue
        L.append((q, cache))
    print(len(L), 'pictures', flush=True); t = time.time(); n = 0
    with Pool(jobs) as P:
        for i, k in enumerate(P.imap_unordered(one, L)):
            n += max(k, 0)
            if i % 20 == 19: print('  %d of %d, %d buildings, %.0f s' % (i + 1, len(L), n, time.time() - t), flush=True)
    print(n, 'buildings in', round(time.time() - t), 's')


def gather(cache):
    D = {}
    for f in glob.glob(cache + '/*.npz'):
        d = np.load(f)
        for (tx, tz, i), v in zip(d['I'].tolist(), d['V']): D.setdefault((tx, tz), {})[i] = v
    return D



def area(R): x, y = R[:, 0], R[:, 1]; return abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2


def compare(cache):
    K = []
    for (tx, tz), d in gather(cache).items():
        for i, (k, h, _, _, R) in enumerate(walk(open(os.path.join(T, '%d_%d.bin' % (tx, tz)), 'rb').read())[2]):
            if h in GUESS or i not in d or len(R) < 3: continue
            K.append((k, h / 10, area(R), *map(float, d[i]), tx, tz))
    K = np.array(K); np.save(os.path.join(cache, 'known.npy'), K); lv = np.round((K[:, 1] - 1) / 3.3, 3); fl = np.abs(lv - np.round(lv)) < 0.02; print(len(K), 'known,', int(fl.sum()), 'by their floors')
    for a, b in ((0, 60), (60, 150), (150, 400), (400, 1e9)):
        for f in (1, 2, 3, 4, 5, 6, 8, 10, 12, 15):
            m = fl & (np.round(lv) == f) & (K[:, 2] >= a) & (K[:, 2] < b) & (K[:, 6] > 0.35)
            if m.sum() >= 15: print('  %4.0f to %-5.0f m2, %2d floors (%5d): the middle one %.1f, 75th %.1f, 90th %.1f, half of them from %.1f to %.1f' % (a, min(b, 99999), f, m.sum(), *(np.median(K[m, j]) for j in (3, 4, 5)), *np.percentile(K[m, 4], [25, 75])))



# From what was measured to floors. The satellites see a tall narrow building too low, and one floor from two only roughly: so what they saw is set against the 15,700 buildings whose floors the map
# knows, by size of ground, and as many are given one, two, three... floors as have them there. Tried on the half of them it hadn't seen: 49 in 100 right and 91 within a floor (two floors for all,
# as before: 41 and 93); those of four floors and more missed by 2.4 on average (4.2), of seven and more by 4.5 (9.5)
SIZES = [60, 110, 170, 260, 400, 700]


def signs(A, V):
    a, b, c = (np.log(np.maximum(V[:, j], m)) for j, m in ((0, 0.8), (1, 1.0), (2, 1.2))); la = np.log(np.maximum(A, 20)); return np.stack([np.ones_like(a), a, b, c, c * c, la, la * c, V[:, 3]], 1)


def calibrate(cache):
    K = np.load(os.path.join(cache, 'known.npy')); lv = (K[:, 1] - 1) / 3.3; f = np.round(lv); m = (np.abs(lv - f) < 0.02) & (f >= 1) & (K[:, 6] > 0.12) & (K[:, 5] > 1.5) & ~np.isin(K[:, 0], (5, 6, 7, 8)); K, f = K[m], f[m]
    Z = signs(K[:, 2], K[:, 3:8]); w = np.sqrt(1 + 1.5 * (f > 2)); c = np.linalg.lstsq(Z * w[:, None], np.log(f) * w, rcond=None)[0]; s = Z @ c; E = np.digitize(K[:, 2], SIZES); L = []
    for e in range(len(SIZES) + 1):
        q, g = np.sort(s[E == e]), np.sort(f[E == e]); at = np.searchsorted(g, np.arange(2, 31)); L.append(np.where(at < len(q), q[np.minimum(at, len(q) - 1)], np.inf))
    return c, L


def apply(cache):
    c, L = calibrate(cache); D = gather(cache); f0 = os.path.join(cache, 'guessed.json'); was = json.load(open(f0)) if os.path.exists(f0) else {}; N = np.zeros(40, int); n = files = 0
    for (tx, tz), d in sorted(D.items()):
        f = os.path.join(T, '%d_%d.bin' % (tx, tz)); u8 = open(f, 'rb').read(); B = walk(u8)[2]; key = '%d_%d' % (tx, tz)
        # (which of them were guesses, kept from the first time: what's written here isn't what the map knows)
        G = was.setdefault(key, [i for i, (k, h, *_) in enumerate(B) if h in GUESS and k not in (6, 7, 8) and h not in (30, 35, 40)]); J = [i for i in G if i in d and len(B[i][4]) > 2]
        if not J: continue
        A = np.array([area(B[i][4]) for i in J]); V = np.array([d[i] for i in J], 'f8'); s = signs(A, V) @ c; E = np.digitize(A, SIZES); fl = np.array([1 + np.searchsorted(L[e], v, side='right') for e, v in zip(E, s)]); seen = (V[:, 3] > 0.12) & (V[:, 2] > 1.5)
        fl[~seen] = np.where(A[~seen] < 110, 1, 2); new = {}
        # (nobody builds ten floors on a house's ground, and none that nothing was seen of: a mast, a tree on a hill or the tower next door had got into some small ones)
        fl = np.minimum(fl, np.select([A < 90, A < 150, A < 220, A < 320, A < 480], [3, 4, 6, 9, 14], 40)); fl = np.minimum(fl, np.floor(V[:, 2] / 3.1 * np.where(A < 400, 1.6, 1.3) + 1).astype(int)); fl = np.where(V[:, 3] < 0.3, np.minimum(fl, 4), fl); fl = np.maximum(fl, 1)   # (under trees, or gone: a small house has one floor)
        for i, k, h in zip(J, fl.tolist(), V): new[i] = int(round(min(20, max(3.6, h[1] * 1.15)) * 10)) if B[i][0] == 5 else k * 31 + 3; N[min(k, 39)] += 1   # (a shed or a factory: as high as it is, not in floors)
        out, o = bytearray(), 0
        for i in sorted(new): out += u8[o:B[i][2]]; put(out, new[i]); o = B[i][3]
        out += u8[o:]; open(f, 'wb').write(out); n += len(new); files += 1
    json.dump(was, open(f0, 'w')); print(n, 'buildings in', files, 'tiles; floors:', {i: int(v) for i, v in enumerate(N) if v})


def put(b, v):
    while v > 127: b.append(v & 127 | 128); v >>= 7
    b.append(v)


if __name__ == '__main__':
    A = sys.argv[1:]; opt = {a[2:]: A[i + 1] for i, a in enumerate(A) if a.startswith('--')}
    if A[0] == 'measure': measure(A[1], int(opt.get('jobs', 2)), tuple(map(float, opt['at'].split(','))) if 'at' in opt else None)
    if A[0] == 'compare': compare(A[1])
    if A[0] == 'apply': apply(A[1])
