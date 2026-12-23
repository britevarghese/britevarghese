#!/usr/bin/env python3
"""Mend what converting a car (tools/cars.py) left wrong in its model, without its source.

usage: python3 tools/mend.py <id> <in.glb> <out.glb>

  solid   a part's picture is solid, but its maker marked it see-through: drawn so, what lies behind it came through in
          front (the Bronco's hard top, nearly all of the Huracan's trim). Marked solid.
  line    two-tone paint, a stripe: the triangles were sorted into the game's paint and the model's own trim one by one,
          by their colour, and those lying across the line left sawteeth of the maker's paint along it. Cut along it.
  slits   holes mesh reduction tore in the paint, closed over their own rims.
  stitch  a crack it left between two stretches of paint, sewn up from side to side.
  lamp    a lamp whose triangles went by their colour to the paint, the trim and the lamp: one lamp again, with the
          picture of its lens.
  under   a small place torn past sewing: a patch of paint laid just under it, shaped after what is left round it.
  bulbs   head lamps sorted into the body's paint, or their glass into the trim: lamps again.
  panes   pieces of the windows gone to the trim, by the dirt drawn on them, hanging in the panes as shards: glass.
  lens    a head lamp's glass sorted in part with the windows' (by its height): all the lamp's, and clear.

Needs numpy, scipy and pillow. CARS says what is done to which car.
"""
import io, sys
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from unskin import *

CARS = {
    'bronco': dict(solid=['main_color', 'digital_meter', 'mashine1'], line=dict(trim='trim:main_color', paint='paint:main_color', rgb=(158, 8, 5), tol=.4, chroma=.08,
        # (the stripe along its sides, ragged in the picture itself: a clean one over it, its middle's height along the car)
        band=dict(x=.74, z=(-1.93, 1.9), half=.0095, mid=[(-1.8, 1.2752), (-1.4, 1.2706), (-1, 1.2615), (-.6, 1.2535), (-.2, 1.2452), (.2, 1.2352), (.6, 1.2275), (1, 1.2182), (1.4, 1.209), (1.8, 1.198)]))),
    'huracan': dict(solid=['lambert15SG', 'lambert16SG']),
    'p930': dict(mask=['930_stickers']),
    'hauler': dict(line=[dict(trim='trim:Material', paint='paint:Material', rgb=(196, 82, 36), tol=.3, chroma=.2), dict(trim='trim:Material2', paint='paint:Material2', rgb=(196, 82, 36), tol=.3, chroma=.2)]),
    'drover': dict(lamp=dict(trim='trim:Body', take=('paint:Body', 'tail:Body', 'trim:Body'), box=((.55, .7, -2.25), (1.0, 1.34, -1.8)), uv=(.24, .82, .56, .985), lens=[(.249, .841, .376, .970), (.384, .851, .508, .980)]), panes=dict(glass=('glass:Body', 'screen:Body'), trim='trim:Body', above=1.2)),
    'm4csl': dict(slits=dict(paint='paint:Car_Paint', box=((-.1, .7, -1.7), (1.1, 1.42, 1.75)), longest=.5), stitch=dict(paint='paint:Car_Paint', boxes=[((.7, .84, -1.5), (1, .93, -.67)), ((.7, .84, -.645), (1, .93, .722)), ((.7, .84, .75), (1, .93, 1.3)), ((.4, 1.1, -1.4), (.75, 1.4, -.5), None, .06), ((.05, .8, .85), (.75, 1.0, 1.35), None)], gap=.03),
        under=dict(paint='paint:Car_Paint', at=[((.55, 1.3, -1.085), .075), ((.045, .965, .975), .075)])),
    'rhino': dict(bulbs=dict(part='paint:Body', box=((.6, .7, 2.44), (1.05, .95, 2.47)))),
    'thar': dict(bulbs=dict(part='trim:aiStandardSurface8SG', box=((.4, .95, 1.4), (.7, 1.2, 1.8)))),
    'trekker': dict(lens=dict(glass='Glow_Glass', nose=1.5, clear=((.86, .9, .93), .2))),
    'bruiser': dict(lens=dict(glass='tinted_glass', nose=1.9, tail=-2.6)),
}


class Car:
    """A model as a list of parts (its name and material, its corners P, their normals N and places in the picture U, its triangles T)."""
    def __init__(self, path):
        self.j, self.B = read(path); self.parts, self.images = [], {}
        for nd in self.j['nodes']:
            for q in self.j['meshes'][nd['mesh']]['primitives']:
                a = q['attributes']; get = lambda k: real(self.j, a[k], raw(self.j, self.B, a[k])) if k in a else None
                P = get('POSITION') * np.array(nd.get('scale', [1] * 3)) + np.array(nd.get('translation', [0] * 3))
                self.parts.append(dict(name=self.j['meshes'][nd['mesh']]['name'], mat=q['material'], P=P, N=get('NORMAL'), U=get('TEXCOORD_0'), T=raw(self.j, self.B, q['indices']).reshape(-1, 3).astype(np.int64), node=nd, prim=q))

    def mat(self, i): return self.j['materials'][i]
    def of(self, material): return [p for p in self.parts if self.mat(p['mat'])['name'] == material]
    def tris(self): return sum(len(p['T']) for p in self.parts)

    def source(self, i): return self.j['textures'][i]['extensions']['EXT_texture_webp']['source']

    def bytes(self, i):
        v = self.j['bufferViews'][self.j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return bytes(self.B[o:o + v['byteLength']])

    def picture(self, m):
        i = self.source(self.mat(m)['pbrMetallicRoughness']['baseColorTexture']['index']); return i, np.asarray(Image.open(io.BytesIO(self.bytes(i))).convert('RGB')).astype(float) / 255

    def save(self, path):
        j, blob, views, acc = self.j, bytearray(), [], []

        def put(x, target=None, stride=None):
            while len(blob) % 4: blob.append(0)
            v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(x)}
            if target: v['target'] = target
            if stride: v['byteStride'] = stride
            blob.extend(x); views.append(v); return len(views) - 1

        def attr(x, kind, comp, norm, minmax=False):
            size = x.dtype.itemsize * x.shape[1]; pad = -size % 4; y = np.pad(np.ascontiguousarray(x).view(np.uint8).reshape(len(x), size), ((0, 0), (0, pad))); a = dict(bufferView=put(y.tobytes(), 34962, size + pad), componentType=comp, count=len(x), type=kind)
            if norm: a['normalized'] = True
            if minmax: a.update(min=x.min(0).tolist(), max=x.max(0).tolist())
            acc.append(a); return len(acc) - 1

        small = 'KHR_mesh_quantization' in j.get('extensionsUsed', []); meshes, nodes = [], []
        for p in self.parts:
            if not len(p['T']): continue
            used, t = np.unique(p['T'], return_inverse=True); t = t.reshape(-1, 3); P, N = p['P'][used], p['N'][used]; U = None if p['U'] is None else p['U'][used]; node = {'name': p['name'], 'mesh': len(meshes)}; at = {}
            if 'prim' in p:                                  # (untouched: its numbers as they were)
                a = p['prim']['attributes']; q = {k: raw(j, self.B, i)[used] for k, i in a.items()}; node.update({k: p['node'][k] for k in ('translation', 'scale') if k in p['node']})
                for k, x in q.items(): o = j['accessors'][a[k]]; at[k] = attr(x, o['type'], o['componentType'], o.get('normalized'), k == 'POSITION')
            elif small:
                mid = (P.min(0) + P.max(0)) / 2; half = max(float(np.abs(P - mid).max()), 1e-6); node.update(translation=mid.tolist(), scale=[half] * 3)
                at = {'POSITION': attr(np.round((P - mid) / half * 32767).astype(np.int16), 'VEC3', 5122, True, True), 'NORMAL': attr(np.round(np.clip(N, -1, 1) * 127).astype(np.int8), 'VEC3', 5120, True)}
                if U is not None: at['TEXCOORD_0'] = attr(np.round(U * 65535).astype(np.uint16), 'VEC2', 5123, True) if U.min() >= 0 and U.max() <= 1 else attr(U.astype(np.float32), 'VEC2', 5126, False)
            else:
                at = {'POSITION': attr(P.astype(np.float32), 'VEC3', 5126, False, True), 'NORMAL': attr(N.astype(np.float32), 'VEC3', 5126, False)}
                if U is not None: at['TEXCOORD_0'] = attr(U.astype(np.float32), 'VEC2', 5126, False)
            wide = len(used) > 65534; acc.append(dict(bufferView=put(t.astype(np.uint32 if wide else np.uint16).tobytes(), 34963), componentType=5125 if wide else 5123, count=t.size, type='SCALAR'))
            meshes.append({'name': p['name'], 'primitives': [{'attributes': at, 'indices': len(acc) - 1, 'material': p['mat']}]}); nodes.append(node)
        images = [dict(im, bufferView=put(self.images.get(i) or self.bytes(i))) for i, im in enumerate(j.get('images', []))]
        while len(blob) % 4: blob.append(0)
        out = dict(j, meshes=meshes, nodes=nodes, scenes=[{'nodes': list(range(len(nodes)))}], scene=0, accessors=acc, bufferViews=views, buffers=[{'byteLength': len(blob)}])
        if images: out['images'] = images
        head = json.dumps(out, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(blob)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
        return len(blob)


def weld(*sets):
    """The same number for the same place (to 0.2 mm), over several lists of points."""
    n = np.cumsum([0] + [len(s) for s in sets]); w = np.unique(np.round(np.concatenate(sets) / 2e-4).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); return [w[a:b] for a, b in zip(n[:-1], n[1:])]


def soup(car, parts, keep=None):
    """The triangles of some parts on their own corners: P, N, U (nan: none) [triangle, corner, axis]."""
    P, N, U = [], [], []
    for i, p in enumerate(parts):
        T = p['T'] if keep is None else p['T'][keep[i]]; P.append(p['P'][T]); N.append(p['N'][T]); U.append(p['U'][T] if p['U'] is not None else np.full(T.shape + (2,), np.nan))
    return np.concatenate(P), np.concatenate(N), np.concatenate(U)


def pack(P, N, U):
    """Triangles on their own corners as shared corners."""
    k = np.c_[np.round(P.reshape(-1, 3) / 2e-5), np.round(N.reshape(-1, 3) * 100)]
    if U is not None: k = np.c_[k, np.round(U.reshape(-1, 2) * 20000)]
    _, first, inv = np.unique(k.astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return dict(P=P.reshape(-1, 3)[first], N=N.reshape(-1, 3)[first], U=None if U is None else U.reshape(-1, 2)[first], T=inv.reshape(-1, 3))


def neighbours(P, N, U, known, fold=.5):
    """Places in the picture for triangles that lost theirs (nan), from those that lie edge to edge with them: a corner
    shared has its neighbour's, a corner over the shared edge the place the neighbour's own spread leads to there."""
    U = U.copy(); w = weld(P.reshape(-1, 3))[0].reshape(-1, 3)
    edge = {}
    for t in np.where(known)[0]:
        for a in range(3): edge.setdefault((w[t, a], w[t, (a + 1) % 3]), t)
    todo = set(np.where(~known)[0]); found = known.copy()
    n = shape(P.reshape(-1, 3), np.arange(len(P) * 3).reshape(-1, 3))[0]
    for t in list(todo):
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3; s = edge.get((w[t, b], w[t, a]))
            if s is None or (n[s] * n[t]).sum() < fold: continue
            i, k = list(w[s]).index(w[t, a]), list(w[s]).index(w[t, b]); o = 3 - i - k
            A, E = P[t, a], P[t, b] - P[t, a]; L = np.linalg.norm(E)
            if L < 1e-6: continue
            E = E / L; d = P[s, o] - A; so, sv = d @ E, np.linalg.norm(d - (d @ E) * E); d = P[t, c] - A; to, tv = d @ E, np.linalg.norm(d - (d @ E) * E)
            if sv < 1e-4: continue
            du = (U[s, k] - U[s, i]) / L; dv = (U[s, o] - U[s, i] - du * so) / sv
            U[t, a], U[t, b], U[t, c] = U[s, i], U[s, k], U[s, i] + du * to - dv * tv; found[t] = True; break
    return U, found


def line(car, o):
    """Two-tone paint cut along the line its picture draws."""
    trims, paints = car.of(o['trim']), car.of(o['paint']); mt, mp = trims[0]['mat'], paints[0]['mat']; image, rgb = car.picture(mt); h, w = rgb.shape[:2]
    far = np.linalg.norm(rgb - np.array(o['rgb']) / 255, axis=2); f = gaussian_filter(far - o['tol'], .7)
    band = o.get('band'); mid = np.polyfit(*np.array(band['mid']).T, 3) if band else None

    def at(uv, xyz):
        g = map_coordinates(f, [np.mod(uv[..., 1], 1) * (h - 1), np.mod(uv[..., 0], 1) * (w - 1)], order=1, mode='nearest')
        if not band: return g
        off = np.abs(xyz[..., 1] - np.polyval(mid, xyz[..., 2])); own = np.minimum(np.minimum(band['half'] - off, xyz[..., 2] - band['z'][0]), band['z'][1] - xyz[..., 2]) * 20
        return np.where((np.abs(xyz[..., 0]) > band['x']) & (off < .045), own, g)
    (Pt, Nt, Ut), (Pp, Np, Up) = soup(car, trims), soup(car, paints); P, N, U = np.concatenate([Pt, Pp]), np.concatenate([Nt, Np]), np.concatenate([Ut, Up]); was = np.r_[np.ones(len(Pt), bool), np.zeros(len(Pp), bool)]
    known = ~np.isnan(U).any((1, 2)); guessed = ~known
    if guessed.any(): U, known = neighbours(P, N, U, known)
    # which triangles have both on them (looked at 45 places each)
    b = np.array([(x, y, 8 - x - y) for x in range(9) for y in range(9 - x)]) / 8; v = np.full((len(P), len(b)), np.nan); v[known] = at(np.einsum('kj,tjc->tkc', b, U[known]), np.einsum('kj,tjc->tkc', b, P[known])); share = (v > 0).mean(1)
    size = np.linalg.norm(P - np.roll(P, 1, 1), axis=2).max(1); mixed = known & (share > .01) & (share < .99) & (size > .004)
    # (a guessed place is good near the edge it was led over from; a triangle of the maker's own trim colour wholly stays)
    print(f'  {o["trim"]}: {len(Pt)} trim, {len(Pp)} paint, {mixed.sum()} across the line ({(mixed & guessed).sum()} placed by their neighbours)')
    out = {True: [[], [], []], False: [[], [], []]}
    def keep(side, p, n, u):
        for k, x in zip(out[side], (p, n, u)): k.append(x)
    if band: near = known & ~mixed & (np.abs(P[..., 1] - np.polyval(mid, P[..., 2])).min(1) < .045) & (np.abs(P[..., 0]).min(1) > band['x']); was = np.where(near, share > .5, was)
    for side in (True, False): k = ~mixed & (was == side); keep(side, P[k], N[k], U[k])
    p, n, u = P[mixed], N[mixed], U[mixed]
    for _ in range(12):                                      # halved over the longest side while the line crosses and they are long
        e = np.linalg.norm(p - np.roll(p, -1, 1), axis=2); v = at(np.einsum('kj,tjc->tkc', b, u), np.einsum('kj,tjc->tkc', b, p)); share = (v > 0).mean(1); cut = (share > 0) & (share < 1) & (e.max(1) > .024)
        for side in (True, False): k = ~cut & ((share == 1) if side else (share == 0)); keep(side, p[k], n[k], u[k])
        small = ~cut & (share > 0) & (share < 1)
        # (small enough: cut where the line crosses its sides)
        q, m, z = p[small], n[small], u[small]; s = at(z, q)
        for i in range(len(q)):
            pos = s[i] > 0
            if pos.all() or not pos.any(): keep(bool(share[small][i] > .5), q[i][None], m[i][None], z[i][None]); continue
            lone = int(np.where(pos == (pos.sum() == 1))[0][0]); a, c, d = lone, (lone + 1) % 3, (lone + 2) % 3; mix = lambda x, r, t: x[i][a] + (x[i][r] - x[i][a]) * t
            t1, t2 = s[i][a] / (s[i][a] - s[i][c]), s[i][a] / (s[i][a] - s[i][d]); X = [[mix(x, c, t1), mix(x, d, t2)] for x in (q, m, z)]
            keep(bool(pos[a]), *[np.array([[x[i][a], y[0], y[1]]]) for x, y in zip((q, m, z), X)]); keep(not pos[a], *[np.array([[y[0], x[i][c], x[i][d]], [y[0], x[i][d], y[1]]]) for x, y in zip((q, m, z), X)])
        p, n, u, e = p[cut], n[cut], u[cut], e[cut]
        if not len(p): break
        k = e.argmax(1); r = np.arange(len(p)); new = []
        for x in (p, n, u): a, c, d = x[r, k], x[r, (k + 1) % 3], x[r, (k + 2) % 3]; g = (a + c) / 2; new.append(np.concatenate([np.stack([a, g, d], 1), np.stack([g, c, d], 1)]))
        p, n, u = new; n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    # the maker's paint out of the picture: what blends into it along the line takes the colour beside it
    bad = (far < o['tol'] + .1) | (rgb[..., 0] - rgb[..., 1:].mean(2) > o['chroma']); near = distance_transform_edt(bad, return_distances=False, return_indices=True); clean = rgb[near[0], near[1]]; b8 = io.BytesIO(); Image.fromarray(np.round(clean * 255).astype(np.uint8)).save(b8, 'WEBP', quality=88, method=6); car.images[image] = b8.getvalue()
    car.parts = [q for q in car.parts if q['mat'] not in (mt, mp)]
    for side, mat, name in ((True, mt, trims[0]['name']), (False, mp, paints[0]['name'])):
        q, m, z = (np.concatenate(x) for x in out[side])
        if side and band:                                    # (the stripe: white all along)
            i = np.unravel_index(gaussian_filter(rgb.min(2), 3).argmax(), (h, w)); c = q.mean(1); z[(np.abs(c[:, 0]) > band['x']) & (np.abs(c[:, 1] - np.polyval(mid, c[:, 2])) < .045)] = (i[1] / (w - 1), i[0] / (h - 1))
        a = shape(q.reshape(-1, 3), np.arange(len(q) * 3).reshape(-1, 3))[1] > 1e-9; textured = side or paints[0]['U'] is not None
        car.parts.append(dict(name=name, mat=mat, **pack(q[a], m[a], np.nan_to_num(z[a]) if textured else None)))


def slits(car, o):
    """Holes in the paint closed over their own rims (those no longer round than `longest`, in the box)."""
    parts = car.of(o['paint']); P = np.concatenate([p['P'] for p in parts]); N = np.concatenate([p['N'] for p in parts]); k = np.cumsum([0] + [len(p['P']) for p in parts]); T = np.concatenate([p['T'] + a for p, a in zip(parts, k)])
    e, _, w = rims(P, T); nxt = {}
    ok = within((P[e[:, 0]] + P[e[:, 1]]) / 2, [o['box']])
    for (a, b), (i, j) in zip(w[ok], e[ok]): nxt.setdefault(b, []).append((a, j, i))   # (round the hole: against its neighbours)
    loops = []
    while nxt:
        a = next(iter(nxt)); path, seen = [], {}
        while True:
            if a in seen:                                    # back where it has been: that stretch is a loop of its own
                s = seen[a]; loops.append([i for _, i in path[s:]]); [seen.pop(q) for q, _ in path[s:]]; path = path[:s]
            if a not in nxt: break
            b, i, _ = nxt[a].pop()
            if not nxt[a]: del nxt[a]
            seen[a] = len(path); path.append((a, i)); a = b
    new = []
    for l in loops:
        q = P[l]; r = np.linalg.norm(q - np.roll(q, -1, 0), axis=1).sum(); m = len(l)
        if m < 3 or r > o['longest'] or m > 90: continue
        # the least surface over the rim
        A = lambda i, k, j: np.linalg.norm(np.cross(q[k] - q[i], q[j] - q[i])) / 2
        C, S = np.zeros((m, m)), np.zeros((m, m), int)
        for g in range(2, m):
            for i in range(m - g):
                c = [C[i, k] + C[k, i + g] + A(i, k, i + g) for k in range(i + 1, i + g)]; k = int(np.argmin(c)); C[i, i + g], S[i, i + g] = c[k], i + 1 + k
        if C[0, m - 1] < 1e-7: continue
        print(f'  hole {C[0, m - 1] * 1e4:6.2f} cm2, {r * 100:5.1f} cm round, at', q.mean(0).round(2)); todo = [(0, m - 1)]
        while todo:
            i, j = todo.pop()
            if j - i > 1: k = S[i, j]; new.append((l[i], l[k], l[j])); todo += [(i, k), (k, j)]
    t = np.array(new); g = shape(P, t)[0]; turned = (g * N[t].mean(1)).sum(1) < 0; t[turned] = t[turned][:, ::-1]
    car.parts.append(dict(name=parts[0]['name'] + ':mended', mat=parts[0]['mat'], **pack(P[t], N[t], None)))


def stitch(car, o):
    """Cracks along the car sewn up: each edge of one joined to the edge across from it (nearer than `gap`), in the boxes
    (each with the way its cracks run, None for any, else along the car, and a gap of its own)."""
    parts = car.of(o['paint']); P = np.concatenate([p['P'] for p in parts]); N = np.concatenate([p['N'] for p in parts]); k = np.cumsum([0] + [len(p['P']) for p in parts]); T = np.concatenate([p['T'] + a for p, a in zip(parts, k)])
    e, _, w = rims(P, T); A, B = P[e[:, 0]], P[e[:, 1]]; d = (B - A) / np.maximum(np.linalg.norm(B - A, axis=1)[:, None], 1e-9); q, n = [], []
    for lo, hi, *more in o['boxes']:
        box = (lo, hi); most = more[1] if len(more) > 1 else o['gap']; k = np.where(within((A + B) / 2, [box], .01) & ((np.abs(d[:, 2]) > .45) | bool(more)))[0]; l = 0

        def across(x, i):                                    # the nearest place on the edges running the other way
            c = k[(d[k] @ d[i] < -.3) & (np.sign(A[k, 0]) == np.sign(x[0]))]; v = B[c] - A[c]; t = np.clip(((x - A[c]) * v).sum(1) / np.maximum((v ** 2).sum(1), 1e-12), 0, 1); f = A[c] + v * t[:, None]; g = np.linalg.norm(f - x, axis=1)
            return (f[g.argmin()], g.min()) if len(c) else (x, 9)
        for i in k:
            if not within(((A[i] + B[i]) / 2)[None], [box])[0]: continue
            m = max(1, int(np.ceil(np.linalg.norm(B[i] - A[i]) / .01))); x = A[i] + (B[i] - A[i]) * np.linspace(0, 1, m + 1)[:, None]; na, nb = N[e[i]]; c = [across(y, i) for y in x]
            for a in range(m):
                (f, g), (f2, g2) = c[a], c[a + 1]
                if max(g, g2) > most or g + g2 < 2e-4: continue
                nn = (na + nb) / 2; nn = nn / np.linalg.norm(nn); under = nn * 2e-4; quad = [[x[a + 1], x[a], f], [x[a + 1], f, f2]]; q += [[y - under for y in t] for t in quad]; n += [[nn] * 3] * 2; l += np.linalg.norm(x[a + 1] - x[a])
        print(f'  sewn: {l * 50:.0f} cm at z {box[0][2]} to {box[1][2]}')
    q, n = np.array(q), np.array(n); g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); turned = (g * n[:, 0]).sum(1) < 0; q[turned] = q[turned][:, ::-1]
    car.parts.append(dict(name=parts[0]['name'] + ':sewn', mat=parts[0]['mat'], **pack(q, n, None)))


def under(car, o):
    """A patch under each place: the surface fitted to the paint round it (its height a quadratic over its mean plane)."""
    parts = car.of(o['paint']); P = np.concatenate([p['P'] for p in parts]); N = np.concatenate([p['N'] for p in parts])
    for (x, y, z), r in o['at']:
        for s in (1, -1):
            c = np.array([x * s, y, z]); k = np.linalg.norm(P - c, axis=1) < r * 1.8; n = N[k].mean(0); n /= np.linalg.norm(n); k &= (N @ n) > .8; m = P[k].mean(0); a = np.cross(n, [0, 0, 1]); a /= np.linalg.norm(a); b = np.cross(n, a); q = P[k] - m; u, v, h = q @ a, q @ b, q @ n
            f = lambda u, v: np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], -1); w = np.linalg.lstsq(f(u, v), h, rcond=None)[0]; keep = np.abs(f(u, v) @ w - h) < .004; w = np.linalg.lstsq(f(u[keep], v[keep]), h[keep], rcond=None)[0]; o0 = np.array([(c - m) @ a, (c - m) @ b])
            g = np.linspace(-r, r, 13); U, V = np.meshgrid(g + o0[0], g + o0[1], indexing='ij'); X = m + U[..., None] * a + V[..., None] * b + (f(U, V) @ w - .0025)[..., None] * n
            d = n - (w[1] + 2 * w[3] * U + w[4] * V)[..., None] * a - (w[2] + w[4] * U + 2 * w[5] * V)[..., None] * b; d /= np.linalg.norm(d, axis=-1, keepdims=True); i, j = np.meshgrid(np.arange(12), np.arange(12), indexing='ij'); id = lambda i, j: i * 13 + j
            T = np.concatenate([np.stack([id(i, j), id(i + 1, j), id(i + 1, j + 1)], -1).reshape(-1, 3), np.stack([id(i, j), id(i + 1, j + 1), id(i, j + 1)], -1).reshape(-1, 3)]); X, d = X.reshape(-1, 3), d.reshape(-1, 3)
            if (shape(X, T)[0] * d[T[:, 0]]).sum() < 0: T = T[:, ::-1]
            print(f'  under {c.round(2).tolist()}: fits to {np.abs(f(u[keep], v[keep]) @ w - h[keep]).mean() * 1000:.1f} mm'); car.parts.append(dict(name=parts[0]['name'] + ':under', mat=parts[0]['mat'], P=X, N=d, U=None, T=T))


def bulbs(car, o):
    """The triangles in the box (both sides) of a part to the head lamps: their glass, or the lamps themselves."""
    base = {'name': 'head:lamp_glass' if 'glass' in o else 'head:lamp', 'doubleSided': True, 'pbrMetallicRoughness': dict(baseColorFactor=[*o['glass'][0], o['glass'][1]] if 'glass' in o else [1, 1, 1, 1], metallicFactor=0, roughnessFactor=.06)}
    if 'glass' in o: base['alphaMode'] = 'BLEND'
    car.j['materials'].append(base); mat = len(car.j['materials']) - 1
    for p in car.of(o['part']):
        c = shape(p['P'], p['T'])[2]; k = within(c, [o['box']])
        for s, side in ((1, 'l'), (-1, 'r')):
            t = k & (c[:, 0] * s > 0)
            if t.any(): print(f'  {t.sum()} triangles of {p["name"]} to head_{side}'); car.parts.append(dict(name=f'head_{side}:{mat}', mat=mat, P=p['P'], N=p['N'], U=None, T=p['T'][t]))
        p['T'] = p['T'][~k]


def lamp(car, o):
    """One lamp again of what lies in the box within the picture of its lens."""
    parts = [p for m in o['take'] for p in car.of(m)]; box = [o['box']]; keep = [within(shape(p['P'], p['T'])[2], box) for p in parts]; P, N, U = soup(car, parts, keep); u0, v0, u1, v1 = o['uv']
    inside = lambda z: (z[..., 0] > u0) & (z[..., 0] < u1) & (z[..., 1] > v0) & (z[..., 1] < v1)
    known = inside(np.nan_to_num(U)).all(1); w = weld(P.reshape(-1, 3))[0].reshape(-1, 3); place = {}
    for t in np.where(known)[0]:
        for c in range(3): place.setdefault(w[t, c], U[t, c])
    mine = known.copy()
    for t in np.where(~known)[0]:
        if all(c in place for c in w[t]): U[t] = [place[c] for c in w[t]]; mine[t] = True
    lost = mine.sum()                                        # (the rest: led over from the ones beside them, as long as they come to lie in the picture)
    for _ in range(6):
        z, got = neighbours(P, N, np.where(mine[:, None, None], U, np.nan), mine, -.2); got &= ~mine & np.any([((z > np.array(b[:2]) - .004) & (z < np.array(b[2:]) + .004)).all((1, 2)) for b in o['lens']], 0)
        if not got.any(): break
        U[got] = z[got]; mine |= got
    print('  led over:', mine.sum() - lost); print('  lamps:', known.sum(), 'triangles had their picture,', (mine & ~known).sum(), 'got it back')
    src = car.of(o['trim'])[0]['mat']; m = json.loads(json.dumps(car.mat(src))); m['name'] = 'tail:' + m['name'].split(':', 1)[1] + '_lens'; car.j['materials'].append(m); at = 0
    for p, k in zip(parts, keep): n = int(k.sum()); idx = np.where(k)[0][mine[at:at + n]]; at += n; p['T'] = np.delete(p['T'], idx, 0)
    car.parts.append(dict(name='tail:lens', mat=len(car.j['materials']) - 1, **pack(P[mine], N[mine], U[mine])))


def panes(car, o):
    """The trim's triangles that carry a pane of glass on, edge to edge and level with it, over `above`: the glass's."""
    glass = [p for m in o['glass'] for p in car.of(m)]; trim = car.of(o['trim'])[0]; G = np.concatenate([p['P'][p['T']] for p in glass]); K = trim['P'][trim['T']]; A = np.concatenate([G, K]); w = weld(A.reshape(-1, 3))[0].reshape(-1, 3)
    n, area, c = shape(A.reshape(-1, 3), np.arange(len(A) * 3).reshape(-1, 3)); longest = np.linalg.norm(A - np.roll(A, 1, 1), axis=2).max(1); mine = np.arange(len(A)) < len(G); edge = {}
    for t in range(len(A)):
        for a in range(3): edge.setdefault(tuple(sorted((w[t, a], w[t, (a + 1) % 3]))), []).append(t)
    todo = list(np.where(mine)[0])
    while todo:
        t = todo.pop()
        for a in range(3):
            for s in edge[tuple(sorted((w[t, a], w[t, (a + 1) % 3])))]:
                # (level with it, no strip of a seal, over the doors' tops)
                if not mine[s] and abs(n[s] @ n[t]) > .9 and 2 * area[s] / longest[s] > .02 and c[s][1] > o['above']: mine[s] = True; todo.append(s)
    k = mine[len(G):]; print('  panes:', k.sum(), 'triangles,', round(area[len(G):][k].sum() * 1e4), 'cm2 to the glass')
    g = glass[0]; m = len(g['P']); g.pop('prim', None); g['P'], g['N'], g['T'] = np.r_[g['P'], trim['P']], np.r_[g['N'], trim['N']], np.r_[g['T'], trim['T'][k] + m]; trim['T'] = trim['T'][~k]


def lens(car, o):
    """The lamps' glass that went with the windows': the head lamps' again (and the tail lamps')."""
    heads = {s: next(p for p in car.parts if p['name'].startswith('head_' + s) and car.mat(p['mat'])['name'] == 'head:' + o['glass']) for s in 'lr'}
    tail = next((p for p in car.parts if car.mat(p['mat'])['name'] == 'tail:' + o['glass']), None)
    for role in ('glass', 'screen'):
        for p in car.of(f'{role}:{o["glass"]}'):
            c = shape(p['P'], p['T'])[2]; gone = np.zeros(len(c), bool)
            for q, k in ((heads['l'], (c[:, 2] > o['nose']) & (c[:, 0] > 0)), (heads['r'], (c[:, 2] > o['nose']) & (c[:, 0] <= 0)), (tail, (c[:, 2] < o.get('tail', -1e9)) if tail else np.zeros(len(c), bool))):
                if not k.any(): continue
                print(f'  {k.sum()} triangles of {p["name"]} to {q["name"]}'); q.pop('prim', None); q['T'] = np.r_[q['T'], p['T'][k] + len(q['P'])]; q['P'], q['N'] = np.r_[q['P'], p['P']], np.r_[q['N'], p['N']]; gone |= k
                if q['U'] is not None: q['U'] = np.r_[q['U'], p['U'] if p['U'] is not None else np.zeros((len(p['P']), 2))]
            p['T'] = p['T'][~gone]
    if 'clear' in o:
        rgb, a = o['clear']; m = car.mat(heads['l']['mat']); m['pbrMetallicRoughness'].update(baseColorFactor=[*rgb, a], metallicFactor=0, roughnessFactor=.06)


def main(car_id, src, dst):
    car, o = Car(src), CARS[car_id]; was = car.tris(); print(car_id)
    for m in car.j['materials']:
        n = m['name'].split(':', 1)[1]
        if n in o.get('solid', []) and m.pop('alphaMode', None): print('  solid:', m['name'])
        if n in o.get('mask', []) and m.get('alphaMode') == 'BLEND': m['alphaMode'] = 'MASK'; print('  cut out:', m['name'])
    for k, f in (('line', line), ('slits', slits), ('stitch', stitch), ('under', under), ('lamp', lamp), ('bulbs', bulbs), ('panes', panes), ('lens', lens)):
        for q in (o[k] if isinstance(o.get(k), list) else [o[k]] if k in o else []): f(car, q)
    print('  triangles', was, '->', car.tris(), ' bytes', len(car.B), '->', car.save(dst))


if __name__ == '__main__': main(*sys.argv[1:])
