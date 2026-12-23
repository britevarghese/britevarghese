#!/usr/bin/env python3
"""Mend a converted car whose maker drew every surface twice, one skin facing out and one facing in, lying in each other.

usage: python3 tools/unskin.py <in.glb> <out.glb> [<donor.glb>]

Simplified apart (tools/cars.py reduce), the two skins no longer lie quite together: the inner one comes through the
outer in patches, each in the other's shadow, and the side toward the sun looks camouflaged. This takes the second skin
out of every part (the game draws them from both sides as it is), which is half the model's triangles. And where the
paint is torn, holes that the dark parts behind it show through, it is patched from the donor: another conversion of
the same car whose paint is whole there. Done to hummerev.glb, the donor the car's first conversion (git show
dce31ff6:TRAILBREAK/public/assets/trucks/hummerev.glb).

Needs numpy and scipy. It reads and writes the quantized form (KHR_mesh_quantization) cars.py writes.
"""
import json, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import ConvexHull, cKDTree

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
RNG = np.random.default_rng(7)


def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


def raw(j, B, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = np.dtype(COMP[a['componentType']]); n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * n
    return np.lib.stride_tricks.as_strided(np.frombuffer(B, np.uint8, offset=off), (a['count'], dt.itemsize * n), (st, 1)).copy().view(dt).reshape(-1, n)


def real(j, i, x):
    return np.maximum(x / np.iinfo(x.dtype).max, -1.0) if j['accessors'][i].get('normalized') else x.astype(float)


def shape(P, T):
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a); l = np.linalg.norm(n, axis=1)
    return n / np.maximum(l[:, None], 1e-12), l / 2, (a + b + c) / 3


def spread(P, T, step):
    """Points strewn over the triangles, one every step m or so (each one's middle first): points, normals, whose."""
    n, A, c = shape(P, T); k = np.maximum(1, np.ceil(A / step ** 2).astype(int)); i = np.repeat(np.arange(len(T)), k)
    u = RNG.random((len(i), 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]
    q = P[T[i, 0]] + (P[T[i, 1]] - P[T[i, 0]]) * u[:, :1] + (P[T[i, 2]] - P[T[i, 0]]) * u[:, 1:]
    first = np.r_[True, i[1:] != i[:-1]]; q[first] = c[i[first]]
    return q, n[i], i


def skins(P, T):
    """Which skin each triangle is in: joined over their edges, but not to one folded back on it."""
    n = shape(P, T)[0]; _, w = np.unique(np.round(P / 2e-4).astype(np.int64), axis=0, return_inverse=True); W = w.ravel()[T]; M = int(W.max()) + 1
    a = np.concatenate([W[:, 0], W[:, 1], W[:, 2]]).astype(np.int64); b = np.concatenate([W[:, 1], W[:, 2], W[:, 0]]).astype(np.int64); t = np.tile(np.arange(len(T)), 3)
    key, back = a * M + b, b * M + a; o = np.argsort(key, kind='stable'); lo, hi = np.searchsorted(key[o], back, 'left'), np.searchsorted(key[o], back, 'right')
    k = hi - lo; h = np.repeat(np.arange(len(a)), k); s = np.arange(k.sum()) - np.repeat(np.cumsum(k) - k, k); g = o[lo[h] + s]
    x, y = t[h], t[g]
    # (not over an edge too short to be one, nor by a sliver, whose way of facing is chance)
    l = np.stack([np.linalg.norm(P[T[:, (q + 1) % 3]] - P[T[:, q]], axis=1) for q in range(3)], 1).max(1); fat = 2 * shape(P, T)[1] / np.maximum(l, 1e-9) > 3e-4
    ok = (a[h] != b[h]) & fat[x] & fat[y] & ((n[x] * n[y]).sum(1) > 0.3)
    return connected_components(coo_matrix((np.ones(ok.sum()), (x[ok], y[ok])), shape=(len(T), len(T))), directed=False)[1]


def covered(q, qn, tree, k, kn, gap, wide, face):
    """For each point: is there a surface among k (normals kn) within gap of its plane and wide along it, facing as (face 1) or against (-1) it."""
    d, i = tree.query(q, k=24, distance_upper_bound=float(np.hypot(gap, wide))); ok = i < len(k); i = np.where(ok, i, 0)
    v = k[i] - q[:, None]; off = np.abs((v * qn[:, None]).sum(2)); side = np.sqrt(np.maximum(0, (v ** 2).sum(2) - off ** 2))
    return (ok & (off < gap) & (side < wide) & ((kn[i] * qn[:, None]).sum(2) * face > 0.5)).any(1)


def outward(P, T):
    """The triangles of the skin that faces out of the car: by the whole of each skin, away from its middle."""
    n, A, c = shape(P, T); core = np.c_[np.clip(c[:, 0], -.55, .55), np.clip(c[:, 1], .85, 1.05), np.clip(c[:, 2], -2.1, 2.2)]; v = c - core
    s = skins(P, T); vote = np.bincount(s, A * np.sign((n * v).sum(1)))
    return vote[s] > 0


def one_skin(P, T):
    keep = outward(P, T)
    if keep.all() or not keep.any(): return np.ones(len(T), bool)
    kq, kn, _ = spread(P, T[keep], .006 if len(T) < 40000 else .009); tree = cKDTree(kq)
    drop = np.flatnonzero(~keep); q, qn, i = spread(P, T[drop], .012); c = covered(q, qn, tree, kq, kn, .004, .016, -1)
    share = np.bincount(i, c, len(drop)) / np.bincount(i, minlength=len(drop))
    out = keep.copy(); out[drop[share < .75]] = True            # (what lies in it alone stays: a hole in one is whole in the other)
    return out


def split(P, N, T, most):
    """The triangles cut across their longest sides until none is longer than most."""
    while True:
        e = np.stack([np.linalg.norm(P[T[:, (k + 1) % 3]] - P[T[:, k]], axis=1) for k in range(3)], 1); k = e.argmax(1); big = e.max(1) > most
        if not big.any(): return P, N, T
        t, k = T[big], k[big]; r = np.arange(len(t)); a, b, c = t[r, k], t[r, (k + 1) % 3], t[r, (k + 2) % 3]; m = len(P) + r
        P = np.r_[P, (P[a] + P[b]) / 2]; q = N[a] + N[b]; N = np.r_[N, q / np.maximum(np.linalg.norm(q, axis=1)[:, None], 1e-9)]
        T = np.r_[T[~big], np.c_[a, m, c], np.c_[m, b, c]]


def parts(j, B, role=None):
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        for q in j['meshes'][nd['mesh']]['primitives']:
            m = j['materials'][q['material']]['name']
            if role and not m.startswith(role + ':'): continue
            i = q['attributes']['POSITION']; s, t = np.array(nd.get('scale', [1, 1, 1])), np.array(nd.get('translation', [0, 0, 0]))
            yield nd, q, m, real(j, i, raw(j, B, i)) * s + t, raw(j, B, q['indices']).reshape(-1, 3).astype(np.int64)


def main(src, dst, donor=None):
    j, B = read(src); views, blob = [], bytearray(); acc = [dict(a) for a in j['accessors']]; was = now = 0

    def put(x, target=None, stride=None):
        while len(blob) % 4: blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(x)}
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        blob.extend(x); views.append(v); return len(views) - 1

    def corners(x):
        x = np.ascontiguousarray(x); size = x.dtype.itemsize * x.shape[1]; pad = (4 - size % 4) % 4; y = x.view(np.uint8).reshape(len(x), size)
        return np.pad(y, ((0, 0), (0, pad))).tobytes(), size + pad

    def add(role, p, n, t, material):
        mid = (p.min(0) + p.max(0)) / 2; half = float(np.abs(p - mid).max()); pos, nor = np.round((p - mid) / half * 32767).astype(np.int16), np.round(n * 127).astype(np.int8); a, b = corners(pos); d, e = corners(nor)
        acc.extend([dict(bufferView=put(a, 34962, b), componentType=5122, normalized=True, count=len(pos), type='VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist()), dict(bufferView=put(d, 34962, e), componentType=5120, normalized=True, count=len(nor), type='VEC3'), dict(bufferView=put(t.astype(np.uint16).tobytes(), 34963), componentType=5123, count=t.size, type='SCALAR')])
        j['meshes'].append({'name': role + ':mended', 'primitives': [{'attributes': {'POSITION': len(acc) - 3, 'NORMAL': len(acc) - 2}, 'indices': len(acc) - 1, 'material': material}]})
        j['nodes'].append({'name': role + ':mended', 'mesh': len(j['meshes']) - 1, 'translation': mid.tolist(), 'scale': [half] * 3}); j['scenes'][j.get('scene', 0)]['nodes'].append(len(j['nodes']) - 1); print(f'  {role} mended with', len(t), 'triangles')
        return len(t)
    # one skin of each part (a material's pieces judged together: they lie side by side)
    mats, kept = {}, {}
    for nd, q, m, P, T in parts(j, B): mats.setdefault(m, []).append((id(q), P, T))
    for m, L in mats.items():
        o = np.cumsum([0] + [len(P) for _, P, _ in L]); P = np.concatenate([p for _, p, _ in L]); T = np.concatenate([t + k for (_, _, t), k in zip(L, o)])
        k = np.ones(len(T), bool) if m.startswith('rim:') else one_skin(P, T); s = np.cumsum([0] + [len(t) for _, _, t in L])
        for (i, _, _), a, b in zip(L, s[:-1], s[1:]): kept[i] = k[a:b]
        was += len(T); now += k.sum(); print(f'{m[:52]:54}{len(T):7} -> {k.sum():6}')
    for me in j['meshes']:
        for q in me['primitives']:
            T = raw(j, B, q['indices']).reshape(-1, 3)[kept[id(q)]]; used, new = np.unique(T, return_inverse=True); new = new.reshape(-1, 3)
            for name, i in q['attributes'].items():
                x = raw(j, B, i)[used]; data, stride = corners(x); acc[i].update(bufferView=put(data, 34962, stride), byteOffset=0, count=len(x))
                if name == 'POSITION' and len(x): acc[i].update(min=x.min(0).tolist(), max=x.max(0).tolist())
            dt = np.uint16 if len(used) < 65535 else np.uint32; acc[q['indices']].update(bufferView=put(new.astype(dt).tobytes(), 34963), byteOffset=0, count=new.size, componentType=5123 if dt is np.uint16 else 5125)
    # the paint's holes, from the donor
    if donor:
        dj, dB = read(donor); D = [(P, real(dj, q['attributes']['NORMAL'], raw(dj, dB, q['attributes']['NORMAL'])), T) for _, q, _, P, T in parts(dj, dB, 'paint')]
        o = np.cumsum([0] + [len(p) for p, _, _ in D]); P = np.concatenate([p for p, _, _ in D]); N = np.concatenate([n for _, n, _ in D]); T = np.concatenate([t + k for (_, _, t), k in zip(D, o)])
        T = T[outward(P, T)]; P, N, T = split(P, N, T, .02)
        K = [(p, t[kept[id(q)]], q) for _, q, _, p, t in parts(j, B, 'paint')]; kp = np.concatenate([p[t].reshape(-1, 3) for p, t, _ in K]); kp, kt = kp, np.arange(len(kp)).reshape(-1, 3)
        # (only where it is torn, a few cm more: a door's shut line, a flap's, are gaps it should have)
        kt = kt[torn(shape(kp, kt)[2], .06)]; kq, kn, _ = spread(kp, kt, .0018); tree = cKDTree(kq); T = T[torn(shape(P, T)[2])]
        # (bare: a point of it with no paint within 2.6 mm along the surface, 2.5 cm off it, a crease's depth, the coarser donor's error)
        n, A, c = shape(P, T); q, qn, i = spread(P, T, .0035); gap = np.bincount(i, ~covered(q, qn, tree, kq, kn, .025, .0026, 1), len(T)) / np.bincount(i, minlength=len(T)); bare = gap > 0
        # (and along the cracks too narrow for that: whatever lies within a centimetre of one)
        z = cracks(kp, kt, tree, kq, kn); hit = cKDTree(z).query(q, distance_upper_bound=.01)[0] < .01 if len(z) else np.zeros(len(q), bool); bare |= np.bincount(i, hit, len(T)) > 0; print('  cracks:', len(z) // 2, 'cm'); near = np.zeros(len(P), bool)
        s = np.full(len(T), -1); s[bare] = connected_components(edges(P, T[bare]), directed=False)[1]; area = np.bincount(s[bare], (A * gap)[bare]); far = area > PATCH
        take = bare & far[np.maximum(s, 0)]
        for i in np.argsort(-area)[:24]: print(f'  hole {area[i] * 1e4:6.1f} cm2 at', c[s == i].mean(0).round(2))
        # (and two rings of the surface round each, to lie under the torn edge)
        for _ in range(2): near[:] = False; near[T[take]] = True; take |= near[T].any(1)
        T = T[take]; used, new = np.unique(T, return_inverse=True); now += add('paint', flush(P[used], N[used], tree, kq, kn), N[used], new.reshape(-1, 3), K[0][2]['material'])
        # (and the mirrors' arms)
        black = [(m, P) for m, L in mats.items() if 'BlackTrims' in m for _, P, _ in L]; at = np.concatenate([P for _, P in black]); at = at[within(at, ARMS)]
        for side in (1, -1): p, n = core(at[at[:, 0] * side > 0]); now += add('trim', p, n, np.arange(len(p)).reshape(-1, 3), next(k for k, x in enumerate(j['materials']) if x['name'] == black[0][0]))
    for im in j.get('images', []):
        v = j['bufferViews'][im['bufferView']]; im['bufferView'] = put(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
    while len(blob) % 4: blob.append(0)
    j['bufferViews'], j['accessors'], j['buffers'] = views, acc, [{'byteLength': len(blob)}]
    head = json.dumps(j, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    with open(dst, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(blob)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print('triangles', was, '->', now, ' bytes', len(B), '->', len(blob))


def edges(P, T):
    """Which of the triangles share a corner."""
    w = np.unique(np.round(P[T].reshape(-1, 3) / 1e-4).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); t = np.repeat(np.arange(len(T)), 3); o = np.argsort(w, kind='stable'); same = w[o][1:] == w[o][:-1]
    return coo_matrix((np.ones(same.sum()), (t[o][1:][same], t[o][:-1][same])), shape=(len(T), len(T)))


def rims(P, T):
    """The edges with a triangle on one side only: [[a, b]], as that triangle goes round, and which it is."""
    w = np.unique(np.round(P / 2e-4).astype(np.int64), axis=0, return_inverse=True)[1].ravel()[T]; M = int(w.max()) + 1
    a, b = np.concatenate([w[:, 0], w[:, 1], w[:, 2]]).astype(np.int64), np.concatenate([w[:, 1], w[:, 2], w[:, 0]]).astype(np.int64)
    e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; lone = (a != b) & ~np.isin(a * M + b, b * M + a)
    return e[lone], np.tile(np.arange(len(T)), 3)[lone], np.c_[a, b][lone]


def cracks(P, T, tree, k, kn):
    """Points every 5 mm along the edges that have the same surface again just across a gap, up to 8 mm."""
    e, t, _ = rims(P, T); a, b = P[e[:, 0]], P[e[:, 1]]; l = np.linalg.norm(b - a, axis=1); m = np.maximum(1, np.ceil(l / .005).astype(int)); i = np.repeat(np.arange(len(e)), m); u = (np.arange(len(i)) - np.repeat(np.cumsum(m) - m, m) + .5) / m[i]
    q = a[i] + (b - a)[i] * u[:, None]; n = shape(P, T)[0][t][i]; out = np.cross((b - a)[i], n); out /= np.maximum(np.linalg.norm(out, axis=1)[:, None], 1e-9); hit = np.zeros(len(q), bool)
    for d in (.002, .0035, .005, .008): hit |= covered(q + out * d, n, tree, k, kn, .012, .0016, 1)
    return q[hit]


def core(q):
    """A solid that fills a convex part from inside, a hair under its faces, so that where it has lost some none show through."""
    m = q.mean(0); q = m + (q - m) * .985; h = ConvexHull(q); t = h.simplices.copy(); n = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); f = (n * h.equations[:, :3]).sum(1) < 0; t[f] = t[f][:, ::-1]
    return q[t].reshape(-1, 3), np.repeat(h.equations[:, :3], 3, 0)


def flush(P, N, tree, k, kn):
    """Points of a coarser surface brought level with the finer one round them (k, its normals kn), a hair under it."""
    for _ in range(2):
        d, i = tree.query(P, k=48, distance_upper_bound=.04); ok = i < len(k); i = np.where(ok, i, 0); v = k[i] - P[:, None]; h = (v * N[:, None]).sum(2); side = (v ** 2).sum(2) - h ** 2
        w = np.where(ok & ((kn[i] * N[:, None]).sum(2) > .7) & (np.abs(h) < .025), 1 / (np.maximum(side, 0) + 1e-6), 0); P = P + N * ((w * h).sum(1) / np.maximum(w.sum(1), 1e-9))[:, None]
    return P - N * .0005


PATCH = 2e-5         # m2: the smallest hole mended
# where the Hummer EV's paint is torn, on both its sides: behind the front wheels, over the back ones up to the cab (but
# not round the charging flap) and on the mirrors; and the feet of the mirrors' arms, which have lost faces
TORN = [((.7, .85, 1.12), (1.3, 1.42, 2.0)), ((.7, .95, -2.0), (1.3, 1.75, -1.0)), ((.7, 1.13, -2.32), (1.3, 1.4, -2.0)), ((.9, 1.4, .6), (1.35, 1.75, 1.05))]
ARMS = [((.93, 1.28, .74), (1.075, 1.352, .92))]


def within(c, boxes, more=0.0):
    q = np.c_[np.abs(c[:, 0]), c[:, 1:]]
    return np.any([np.all((q > np.array(a) - more) & (q < np.array(b) + more), axis=1) for a, b in boxes], axis=0)


def torn(c, more=0.0): return within(c, TORN, more)

if __name__ == '__main__': main(*sys.argv[1:])
