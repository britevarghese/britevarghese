#!/usr/bin/env python3
"""Grow the game's leafy trees (render/Vegetation.js TREE_SETS), in the game's own tree format (tools/trees.py).

usage: python3 -I tools/growtrees.py <scans dir> public/assets/trees [name ...]

<scans dir> holds what they are made of, all in the public domain (public/assets/trees/CREDITS.md): set/LeafSetNNN (leaves
scanned by ambientCG, 2K JPG) and bark/<name>/{diff,nor_gl}.jpg (Poly Haven, 1K).

Each species: its leaves are cut out of their scan and laid along twigs into four sprays (their colours, and which way each
leaf faces); a trunk and boughs are grown into the shape of its crown, each bough reaching for the nearest empty part of it,
as thick as what it carries; at the boughs' ends hang the sprays, bent cards; and every corner knows how deep in the crown
it is (`ao`: what light gets in to it). One metre tall, the trunk at the origin. Needs numpy and Pillow.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

TAU = math.tau


# ---------------------------------------------------------------- leaves
def cut(folder, base, only=None):
    """The leaves of a scan: [(colour RGBA, normal RGB)], each with its stalk at the bottom, trimmed. base: where the stalks are on the scan."""
    n = os.path.basename(folder); pic = lambda k: Image.open(os.path.join(folder, f'{n}_2K-JPG_{k}.jpg'))
    col, op, nor = pic('Color').convert('RGB'), pic('Opacity').convert('L'), pic('NormalGL').convert('RGB')
    small = np.asarray(op.resize((256, 256), Image.BOX)) > 90; seen = np.zeros_like(small, int); out = []; k = 0
    for y, x in zip(*np.nonzero(small)):
        if seen[y, x]: continue
        k += 1; todo = [(y, x)]; seen[y, x] = k; box = [y, x, y, x]; count = 0
        while todo:
            a, b = todo.pop(); count += 1; box = [min(box[0], a), min(box[1], b), max(box[2], a), max(box[3], b)]
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    c, d = a + da, b + db
                    if 0 <= c < 256 and 0 <= d < 256 and small[c, d] and not seen[c, d]: seen[c, d] = k; todo.append((c, d))
        if count < 60: continue
        s = op.width // 256; b = (max(0, box[1] - 1) * s, max(0, box[0] - 1) * s, (box[3] + 2) * s, (box[2] + 2) * s)
        mine = Image.fromarray(((seen == k) * 255).astype('uint8')).resize(op.size, Image.BILINEAR).filter(ImageFilter.MaxFilter(9))
        a = np.minimum(np.asarray(op), np.asarray(mine)); rgba = np.dstack([np.asarray(col), a])
        out.append((Image.fromarray(rgba).crop(b), nor.crop(b)))
    # (the best of them: those with blotches and brown edges only spoil a crown)
    if only:
        def spoilt(l): a = np.asarray(l[0], float); g = a[a[..., 3] > 128]; return (np.mean((g[:, 0] > g[:, 1] * 0.98)) + np.mean(g[:, 1] < 50))
        out = sorted(out, key=spoilt)[:only]
    turn = {'down': 0, 'left': 90, 'right': -90, 'up': 180}[base]; res = []
    for c, m in out:
        if turn:
            c = c.rotate(turn, expand=True); m = np.asarray(m.rotate(turn, expand=True), float) / 127.5 - 1; t = math.radians(turn)
            m = np.dstack([m[..., 0] * math.cos(t) - m[..., 1] * math.sin(t), m[..., 0] * math.sin(t) + m[..., 1] * math.cos(t), m[..., 2]]); m = Image.fromarray(((m + 1) * 127.5).clip(0, 255).astype('uint8'))
        res.append((c, m))
    return res


class Spray:
    """A twig with its leaves, seen from above: its foot at the middle of the bottom edge, growing up. S px square."""

    def __init__(self, S, SS=2):
        self.n = S * SS; self.S = S
        self.col = np.zeros((self.n, self.n, 3)); self.a = np.zeros((self.n, self.n)); self.nor = np.zeros((self.n, self.n, 3)); self.nor[..., 2] = 1; self.h = np.zeros((self.n, self.n))

    def put(self, leaf, x, y, turn, size, shade, tint, tilt=(0, 0)):
        """A leaf with its stalk's foot at x, y (0..1, y up), pointing `turn` (rad, 0 up, + to the left), `size` long (of the spray)."""
        x, y, size = 0.5 + (x - 0.5) * 0.86, y * 0.9, size * 0.88
        c, m = leaf; L = max(4, int(size * self.n)); W = max(3, int(L * c.width / c.height)); c = c.resize((W, L), Image.LANCZOS); m = m.resize((W, L), Image.BILINEAR)
        R = int(math.hypot(L, W)) + 2; big = Image.new('RGBA', (2 * R, 2 * R), (0, 0, 0, 0)); big.paste(c, (R - W // 2, R - L)); bn = Image.new('RGB', (2 * R, 2 * R), (128, 128, 255)); bn.paste(m, (R - W // 2, R - L))
        d = math.degrees(turn); big = np.asarray(big.rotate(d, Image.BICUBIC), float); bn = np.asarray(bn.rotate(d, Image.BILINEAR), float) / 127.5 - 1
        px, py = int(x * self.n), int((1 - y) * self.n); x0, y0 = px - R, py - R
        a0, b0, a1, b1 = max(0, x0), max(0, y0), min(self.n, x0 + 2 * R), min(self.n, y0 + 2 * R)
        if a0 >= a1 or b0 >= b1: return
        src = big[b0 - y0:b1 - y0, a0 - x0:a1 - x0]; sn = bn[b0 - y0:b1 - y0, a0 - x0:a1 - x0]; al = src[..., 3:] / 255; S = np.s_[b0:b1, a0:a1]
        # (its shade on those under it, a little to the side)
        sh = np.asarray(Image.fromarray((al[..., 0] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(self.n * 0.006)), float) / 255
        self.col[S] *= 1 - 0.5 * sh[..., None] * (1 - al)
        self.col[S] = self.col[S] * (1 - al) + (src[..., :3] / 255) ** 2.2 * shade * np.asarray(tint) * al
        t = turn; nx, ny = sn[..., 0] * math.cos(t) - sn[..., 1] * math.sin(t) + tilt[0], sn[..., 0] * math.sin(t) + sn[..., 1] * math.cos(t) + tilt[1]
        self.nor[S] = self.nor[S] * (1 - al) + np.dstack([nx, ny, sn[..., 2]]) * al; self.a[S] = np.maximum(self.a[S], al[..., 0])

    def line(self, x0, y0, x1, y1, w0, w1, col):
        x0, x1, y0, y1 = 0.5 + (x0 - 0.5) * 0.86, 0.5 + (x1 - 0.5) * 0.86, y0 * 0.9, y1 * 0.9; n = self.n; k = max(2, int(math.hypot(x1 - x0, y1 - y0) * n / 1.5))
        for i in range(k):
            t = i / (k - 1); x, y, r = (x0 + (x1 - x0) * t) * n, (1 - y0 - (y1 - y0) * t) * n, max(0.8, (w0 + (w1 - w0) * t) * n)
            a, b, c, d = int(max(0, x - r)), int(max(0, y - r)), int(min(n, x + r + 1)), int(min(n, y + r + 1))
            if a < c and b < d: self.col[b:d, a:c] = col; self.a[b:d, a:c] = 1; self.nor[b:d, a:c] = (0, 0, 1)

    def done(self):
        """Colour (its ground the colour of its own leaves, or their edges are the ground's) and normals, at S px."""
        s = self.n // self.S; f = lambda a: a.reshape(self.S, s, self.S, s, -1).mean((1, 3)); al = f(self.a[..., None]); c = f(self.col * self.a[..., None]) / np.maximum(al, 1e-4)
        # (what lies between: the nearest leaves' colour, found at coarser and coarser sizes)
        q, w = [c * al], [al]
        while len(q[-1]) > 1: h = len(q[-1]) // 2; m = lambda a: a.reshape(h, 2, h, 2, -1).mean((1, 3)); q.append(m(q[-1])); w.append(m(w[-1]))
        g = q[-1] / np.maximum(w[-1], 1e-6)
        for a, b in zip(q[-2::-1], w[-2::-1]): k = np.clip(b * 4, 0, 1); g = np.repeat(np.repeat(g, 2, 0), 2, 1) * (1 - k) + a / np.maximum(b, 1e-6) * k
        c = np.where(al > 0.02, c, g)
        nn = f(self.nor); nn /= np.linalg.norm(nn, axis=2, keepdims=True) + 1e-6
        return np.dstack([np.clip(c, 0, 1) ** (1 / 2.2) * 255, al[..., 0] * 255]).astype('uint8'), ((nn + 1) * 127.5).clip(0, 255).astype('uint8')


def tint(rng, base, by=0.12):
    g = rng.normal(0, by); return [base[0] * (1 + g * 1.4), base[1] * (1 + g * 0.7), base[2] * (1 + g * 0.3)]


def leafy(rng, leaves, S, n=7, size=0.2, out=0.95, pair=False, tone=(1, 1, 1), twig=(0.09, 0.065, 0.04), young=0.0, layers=2, per=7):
    """A spray of leaves on side twigs either side of a main one: n side twigs a side, leaves `size` long, set out at `out` rad."""
    P = Spray(S); L = []
    def shoot(x, y, a, length, k, depth, w):
        m = max(3, int(k)); px, py = x, y
        for i in range(m):
            t = (i + 1) / m; a += rng.normal(0, 0.07); nx, ny = px + -math.sin(a) * length / m, py + math.cos(a) * length / m
            L.append(('t', px, py, nx, ny, w * (1 - 0.7 * t + 0.7 / m), w * (1 - 0.7 * t), depth))
            for s in ((-1, 1) if pair or rng.random() < 0.5 else (1 if i & 1 else -1,)):
                L.append(('l', nx, ny, a + s * out * (1.05 - 0.35 * t) + rng.normal(0, 0.18), size * (0.72 + 0.4 * rng.random()) * (1 - 0.18 * t), depth + rng.random(), t))
            px, py = nx, ny
        L.append(('l', px, py, a + rng.normal(0, 0.15), size * (0.75 + 0.35 * rng.random()), depth + 1.2, 1.0))
    for d in range(layers):
        q = d / max(1, layers - 1)
        shoot(0.5 + rng.normal(0, 0.012), 0.0, rng.normal(0, 0.12), 0.86 - 0.05 * d, per * 1.6, d, 0.0045)
        for i in range(n):
            u = (i + 0.6) / (n + 0.4) * 0.74
            for s in (-1, 1): shoot(0.5 + rng.normal(0, 0.015), u + rng.normal(0, 0.02), s * (1.18 - 0.62 * u) + rng.normal(0, 0.13), (0.44 * math.sin(math.pi * min(1, 0.22 + u * 0.95)) + 0.05) * (0.62 + 0.55 * rng.random()), per * (0.8 + 0.4 * rng.random()), d, 0.0028)
    L.sort(key=lambda e: e[7] if e[0] == 't' else e[5])
    for e in L:
        if e[0] == 't': P.line(*e[1:5], e[5], e[6], twig)
        else:
            _, x, y, a, s, z, t = e; up = min(1, z / layers); g = rng.random() < young * t
            P.put(leaves[rng.integers(len(leaves))], x, y, a, s, (0.42 + 0.62 * up) * (0.86 + 0.28 * rng.random()), tint(rng, [tone[0] * 1.5, tone[1] * 1.25, tone[2] * 0.9] if g else tone), (rng.normal(0, 0.28), rng.normal(0, 0.28)))
    return P.done()


def feathery(rng, S, tone=(0.045, 0.085, 0.022), n=9):
    """Finely divided leaves (a babul's, a rain tree's): fronds of tiny leaflets along ribs."""
    P = Spray(S); rib = (0.10, 0.075, 0.045); jobs = []
    def frond(x, y, a, length, z):
        m = int(length * 62); px, py = x, y
        for i in range(m):
            t = (i + 1) / m; a += rng.normal(0, 0.03); nx, ny = px - math.sin(a) * length / m, py + math.cos(a) * length / m; jobs.append((z, 'r', px, py, nx, ny))
            for s in (-1, 1): jobs.append((z + 0.2 * rng.random(), 'f', nx, ny, a + s * 1.05, 0.034 * (1 - 0.55 * abs(2 * t - 0.9))))
            px, py = nx, ny
    for d in range(3):
        for i in range(n):
            u = (i + 0.4) / n * 0.86
            for s in (-1, 1):
                a = s * (1.12 - 0.66 * u) + rng.normal(0, 0.12); frond(0.5, u, a, 0.42 * math.sin(math.pi * min(1, 0.25 + 0.75 * u)) + 0.08, d)
        frond(0.5, 0.0, rng.normal(0, 0.05), 0.95, d + 0.3)
    jobs.sort(key=lambda j: j[0])
    for j in jobs:
        z = 0.5 + 0.5 * min(1, j[0] / 2.4)
        if j[1] == 'r': P.line(j[2], j[3], j[4], j[5], 0.0022, 0.0022, rib)
        else:
            c = np.asarray(tint(rng, tone, 0.2)) * z * (0.8 + 0.4 * rng.random()) * 1.7; x, y, a, l = j[2:]; P.line(x, y, x - math.sin(a) * l, y + math.cos(a) * l, 0.0042, 0.0022, c)
    return P.done()


def needles(rng, S, tone, tuft=False, length=0.075, n=8):
    """Conifer boughs: needles along twigs (or, for a pine, in brushes at the twigs' ends).

    Each needle dark at its foot, down among the others, and light at its tip; each brush, each twig its own shade, those underneath in the shade of
    those on top; and air between them. (Packed as thick and as even as they were, a few metres off they ran together into solid pads: a pine by the
    road was hung with maple leaves cut out of green felt.)"""
    P = Spray(S); jobs = []; wood = (0.075, 0.05, 0.032)
    def twig(x, y, a, L, z, w, own=1.0):
        m = max(5, int(L * (52 if tuft else 60))); px, py = x, y; from_ = 0.42 if tuft else 0.0
        for i in range(m):
            t = (i + 1) / m; a += rng.normal(0, 0.03); nx, ny = px - math.sin(a) * L / m, py + math.cos(a) * L / m; jobs.append((z - 0.1, px, py, nx, ny, w * (1 - 0.7 * t), w * (1 - 0.7 * t), wood))
            if t > from_:
                u = (t - from_) / (1 - from_)
                for _ in range(4):
                    s = 1 if rng.random() < 0.5 else -1
                    # (a brush: the needles stand out wide low down on it and close forward round its tip)
                    b = a + s * ((0.22 + 0.95 * rng.random() ** 0.8) * (1.15 - 0.6 * u) if tuft else (0.3 + 0.75 * rng.random()) * (1.2 - 0.4 * t)); l = length * (0.62 + 0.55 * rng.random()) * (0.9 + 0.25 * u if tuft else 1 - 0.3 * t); q = rng.random()
                    c = np.asarray(tint(rng, tone, 0.24)) * own * (0.3 + 0.95 * (z + q) / (2.4 if tuft else 3.2)) * (0.78 + 0.44 * u); mx, my = px - math.sin(b) * l * 0.45, py + math.cos(b) * l * 0.45
                    jobs.append((z + q, px, py, mx, my, 0.0018, 0.0018, c * 0.55)); jobs.append((z + q + 0.01, mx, my, px - math.sin(b) * l, py + math.cos(b) * l, 0.0018, 0.0011, c * np.asarray((1.45, 1.35, 1.15))))
            px, py = nx, ny
        if tuft and z > 0: jobs.append((z + 1.2, px, py, px - math.sin(a) * 0.012, py + math.cos(a) * 0.012, 0.003, 0.0018, (0.2, 0.15, 0.075)))   # (its bud)
        return px, py, a
    shade = lambda: float(np.clip(rng.normal(1.0, 0.24), 0.55, 1.6)); n2 = n + 3 if tuft else n
    for d in range(2 if tuft else 3):
        twig(0.5, 0.0, rng.normal(0, 0.04), 0.93, d, 0.0055)
        for i in range(n2):
            u = (i + 0.35 + 0.5 * d * tuft) / n2 * 0.86 + 0.03
            for s in (-1, 1):
                L = (0.43 * math.sin(math.pi * min(1, 0.3 + 0.70 * u)) + 0.05) * ((0.6 + 0.5 * rng.random()) if tuft else (0.85 + 0.25 * rng.random())); a = s * (1.05 - 0.42 * u) + rng.normal(0, 0.1); x, y = 0.5, u + rng.normal(0, 0.012); own = shade()
                twig(x, y, a, L, d, 0.003, own)
                for v in ((0.38, 0.66) if tuft else (0.35, 0.62)):
                    k = s if not tuft or rng.random() < 0.6 else -s; twig(x - math.sin(a) * L * v, y + math.cos(a) * L * v, a - k * 0.62, L * (0.46 if tuft else 0.42), d, 0.002, own * shade())
    jobs.sort(key=lambda j: j[0])
    for _, x0, y0, x1, y1, w0, w1, c in jobs: P.line(x0, y0, x1, y1, w0, w1, c)
    return P.done()


# ---------------------------------------------------------------- the tree
class Part:
    def __init__(self): self.p, self.n, self.u, self.i, self.ao = [], [], [], [], []
    def add(self, p, n, u, ao=1.0):
        n = np.asarray(n, float); self.p.append(tuple(p)); self.n.append(tuple(n / (np.linalg.norm(n) + 1e-9))); self.u.append(u); self.ao.append(ao); return len(self.p) - 1


def grow(rng, points, trunk, step, reach, kill, up=0.0, limbs=(), limit=2600):
    """Boughs from the trunk (a list of points, each after the one before) to the points: each node grows toward the mean of those nearest it. -> nodes, parents."""
    nodes = [np.asarray(p, float) for p in trunk]; par = [-1] + list(range(len(trunk) - 1))
    for foot, way in limbs:                  # (the great limbs it forks into, set out first)
        k = foot
        for q in way: nodes.append(np.asarray(q, float)); par.append(k); k = len(nodes) - 1
    left = np.asarray(points, float); first = [np.zeros(3)] * len(nodes); kids = [0] * len(nodes)
    for _ in range(220):
        if not len(left) or len(nodes) > limit: break
        N = np.asarray(nodes); d = np.linalg.norm(left[:, None] - N[None], axis=2); near = d.argmin(1); far = d[np.arange(len(left)), near]; go = far < reach
        if not go.any(): reach *= 1.35; continue
        new = []
        for k in np.unique(near[go]):
            v = left[go & (near == k)] - N[k]; v = (v / np.linalg.norm(v, axis=1, keepdims=True)).mean(0); v[1] += up; p = par[k]
            if p >= 0: b = N[k] - N[p]; v = v + 0.55 * b / (np.linalg.norm(b) + 1e-9)
            v += rng.normal(0, 0.16, 3); q = N[k] + v / np.linalg.norm(v) * step
            if kids[k] >= 3: continue
            new.append((q, k)); kids[k] += 1
        if not new: break
        for q, k in new: nodes.append(q); par.append(int(k)); kids.append(0)
        d = np.linalg.norm(left[:, None] - np.asarray([q for q, _ in new])[None], axis=2).min(1); left = left[d > kill]
    return np.asarray(nodes), np.asarray(par)


def thick(nodes, par, tip, top, power=2.35):
    """How thick each node is: as many tips as it carries (tip m at an end), `top` at the foot."""
    n = len(nodes); r = np.zeros(n)
    kids = np.bincount(par[par >= 0], minlength=n)
    for k in range(n - 1, -1, -1):          # (each comes after the one it is on)
        if kids[k] == 0: r[k] = tip ** power
        if par[k] >= 0: r[par[k]] += r[k]
    r = r ** (1 / power); f = r[0]; return tip + (r - tip) * (top - tip) / max(f - tip, 1e-6), kids


def tubes(part, nodes, par, r, kids, sides, wrap, flare=None, least=0.0, shade=None):
    """The wood: a tube along each run of nodes, from where it leaves the bough it is on."""
    n = len(nodes); kid = [[] for _ in range(n)]
    for k in range(n):
        if par[k] >= 0: kid[par[k]].append(k)
    starts = [(0, -1)]
    while starts:
        k, p = starts.pop(); run = [p, k] if p >= 0 else [k]
        while kid[k]:
            c = sorted(kid[k], key=lambda j: -r[j]); starts += [(j, k) for j in c[1:] if r[j] > least]; k = c[0]
            if r[k] <= least and len(run) > 2: break
            run.append(k)
        if len(run) < 2: continue
        P = nodes[run]; R = r[run].copy()
        if p >= 0: R[0] = min(R[0], R[1] * 1.25)
        keep = [0]
        for j in range(1, len(run)):        # (nodes that say nothing new left out)
            if j == len(run) - 1 or np.linalg.norm(P[j] - P[keep[-1]]) > 3.2 * max(R[j], 0.004) or abs(R[j] - R[keep[-1]]) > 0.3 * R[keep[-1]]: keep.append(j)
        P, R = P[keep], R[keep]; m = max(3, min(sides, int(3 + R[0 if p < 0 else 1] * 260))); prev = None; v = 0.0; side = np.array([1.0, 0, 0]); rep = max(1, round(TAU * R[min(1, len(R) - 1)] / wrap))
        for j in range(len(P)):
            t = P[min(j + 1, len(P) - 1)] - P[max(0, j - 1)]; t = t / (np.linalg.norm(t) + 1e-9); side = side - t * side.dot(t)
            if np.linalg.norm(side) < 1e-3: side = np.array([0, 0, 1.0]) - t * t[2]
            side = side / np.linalg.norm(side); other = np.cross(t, side)
            if j: v += np.linalg.norm(P[j] - P[j - 1]) / (TAU * max(R[j], 1e-4) / rep)
            row = []
            for q in range(m + 1):
                a = q / m * TAU; d = side * math.cos(a) + other * math.sin(a); rr = R[j] * (flare(P[j][1], a) if flare and p < 0 else 1); w = P[j] + d * rr
                row.append(part.add(w, d + t * 0.05, (q / m * rep, v), shade(w) if shade else 1.0))
            if prev:
                for q in range(m): a, b, c, d = prev[q], prev[q + 1], row[q], row[q + 1]; part.i += [a, b, c, b, d, c]
            prev = row


def build(rng, S):
    """S: a species' shape. -> bark, leaf (Part), its reach."""
    # the crown: lumps (x, y, z, r, flat), the points in them more toward their skins
    lumps = S['lumps'](rng); pts = []
    for x, y, z, rr, f in lumps:
        for _ in range(int(S['points'] * rr * rr / sum(l[3] ** 2 for l in lumps)) + 2):
            v = rng.normal(0, 1, 3); v /= np.linalg.norm(v); u = rng.random() ** 0.36
            if v[1] < 0: v[1] *= S.get('under', 0.45)
            pts.append((x + v[0] * rr * u, y + v[1] * rr * f * u, z + v[2] * rr * u))
    pts = np.asarray(pts); pts[:, 1] = np.minimum(pts[:, 1], 0.985)
    # its trunk, wandering a little, to where the crown begins
    top = S['bole']; m = 9; lean = rng.normal(0, S.get('lean', 0.02), 2); ph = rng.random(4) * TAU; wob = np.array([[math.sin(ph[0] + 4.2 * j / m) - math.sin(ph[0]) + 0.4 * (math.sin(ph[1] + 9 * j / m) - math.sin(ph[1])), math.sin(ph[2] + 3.9 * j / m) - math.sin(ph[2]) + 0.4 * (math.sin(ph[3] + 8 * j / m) - math.sin(ph[3]))] for j in range(m)]) * S.get('wob', 0.008)
    trunk = [(lean[0] * (j / (m - 1)) ** 1.4 + wob[j][0], top * j / (m - 1), lean[1] * (j / (m - 1)) ** 1.4 + wob[j][1]) for j in range(m)]
    if S.get('leader'):
        x, _, z = trunk[-1]; trunk += [(x * (1 - q) + rng.normal(0, 0.004), top + (S['leader'] - top) * q, z * (1 - q) + rng.normal(0, 0.004)) for q in np.linspace(0.12, 1, 9)]
    limbs = []
    for i in range(S.get('limbs', 0)):
        a = i / S['limbs'] * TAU + rng.normal(0, 0.28) + S['seed']; d = np.array([math.cos(a), 0, math.sin(a)]); foot = len(trunk) - 1 - int(rng.integers(0, 3)); f = np.asarray(trunk[foot], float); far = sorted(lumps, key=lambda l: -(l[0] * d[0] + l[2] * d[2]) / (math.hypot(l[0], l[2]) + 0.03) + 0.25 * rng.random())[0]
        to = np.asarray(far[:3], float) * np.array([0.82, 1, 0.82]) - np.array([0, 0.35 * far[3], 0]); mid0 = f + (to - f) * np.array([0.55, 0.36, 0.55]) if S.get('spread', True) else f + (to - f) * 0.5; m2 = 9
        limbs.append((foot, [f * (1 - t) ** 2 + mid0 * 2 * t * (1 - t) + to * t * t + rng.normal(0, 0.0035, 3) for t in np.linspace(1 / m2, 1, m2)]))
    nodes, par = grow(rng, pts, trunk, S.get('step', 0.03), S.get('reach', 0.22), S.get('kill', 0.055), S.get('up', 0.12), limbs)
    r, kids = thick(nodes, par, S.get('tip', 0.0011), S['foot'], S.get('power', 2.35))
    bark, leaf = Part(), Part()
    # where the sprays hang: at the ends, and along the last of the boughs
    ends = [k for k in range(len(nodes)) if par[k] >= 0 and kids[k] == 0]; along = [k for k in range(len(nodes)) if par[k] >= 0 and kids[k] == 1 and r[k] < S.get('leafy', 0.0032) and nodes[k][1] > S.get('low', 0.2)]
    rng.shuffle(along); want = S['cards']; at = ends[:want] + along[:max(0, want - len(ends))]; C = nodes[at]; mid = np.array([np.mean([l[0] for l in lumps]), min(l[1] for l in lumps) - 0.06, np.mean([l[2] for l in lumps])]); LC = np.asarray([l[:3] for l in lumps]); LR = np.asarray([l[3] for l in lumps])
    s0 = S['size']
    def light(p):
        """How much of the sky gets in to a point: what hangs over it and outside it."""
        d = C - p; h = np.linalg.norm(d, axis=1); o = p - mid; o = o / (np.linalg.norm(o) + 1e-6); w = np.exp(-(h / (1.55 * s0)) ** 2) * np.clip(d @ o / (h + 0.02) + 0.65 * d[:, 1] / (h + 0.02) + 0.12, 0, 1); return max(S.get('dark', 0.42), math.exp(-S.get('shade', 0.16) * w.sum()))
    for k in at:
        p = nodes[k]; b = nodes[k] - nodes[par[k]]; b /= np.linalg.norm(b) + 1e-9
        j = int(((np.linalg.norm(LC - p, axis=1)) / LR).argmin()); lump = p - (LC[j] - np.array([0, 0.45 * LR[j], 0])); lump /= np.linalg.norm(lump) + 1e-6; dome = p - mid; dome /= np.linalg.norm(dome) + 1e-6
        # it grows on the way its twig went, out of the crown and drooping at its end; its face to the light
        out = b * 0.55 + lump * 0.65 + dome * 0.3 + rng.normal(0, S.get('mess', 0.28), 3); out[1] += S.get('lift', 0.0); out /= np.linalg.norm(out)
        face = np.array([0, 1.0, 0]) * S.get('flat', 0.7) + lump * 0.8 + rng.normal(0, 0.3, 3); face -= out * face.dot(out); face /= np.linalg.norm(face) + 1e-9; side = np.cross(out, face)
        s = s0 * (0.78 + 0.44 * rng.random()) * (1 if kids[k] == 0 else 0.86); wd = s * S.get('wide', 0.95); cell = rng.integers(4); cu, cv = (cell & 1) * 0.5, (cell >> 1) * 0.5; flip = rng.random() < 0.5; droop, cup = S.get('droop', 0.22) * (0.7 + 0.6 * rng.random()), S.get('cup', 0.16); foot = p - out * s * 0.16; rows = []
        # (a small one two bent quads folded along its twig, a large one four)
        for a in range(3):
            f = a / 2; row = []
            for e in (-1, 0, 1):
                w = foot + out * s * f + side * wd * 0.5 * e - np.array([0, 1, 0]) * s * droop * f * f - face * s * cup * (abs(e) * 0.8 + 0.3 * f * f); n = lump * 0.62 + dome * 0.34 + face * 0.30 + side * e * 0.22 + out * 0.12 * f; u = 0.5 + 0.5 * (e if not flip else -e); row.append((w, n, (cu + 0.004 + 0.492 * u, cv + 0.496 - 0.492 * f)))
            rows.append(row)
        ids = [[leaf.add(w, n, uv, light(w + lump * 0.1 * s0)) for w, n, uv in row] for row in rows]
        for a in range(2):
            for e in range(2): A, B, D, E = ids[a][e], ids[a][e + 1], ids[a + 1][e], ids[a + 1][e + 1]; leaf.i += [A, D, B, B, D, E]
    tubes(bark, nodes, par, r, kids, S.get('sides', 10), S.get('wrap', 0.075), S.get('flare'), S.get('least', 0.0016), lambda w: 0.66 + 0.34 * light(w))
    if S.get('extra'): S['extra'](rng, bark, nodes, par, r)
    P = np.asarray(leaf.p); return bark, leaf, float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 97))


def conifer(rng, S):
    """A straight stem, and boughs in whorls up it: each a rib out from the stem, the sprays along it hanging a little, folded down either side."""
    bark, leaf = Part(), Part(); F, low, W, reach = S['foot'], S['low'], S['whorls'], S['spread']; wob = S.get('wob', 0.004); stem = [np.array([wob * math.sin(5 * y + S['seed']), y, wob * math.cos(4 * y)]) * (1 if y else 0) for y in np.linspace(0, 0.985, 14)]
    nodes, par, r = list(stem), [-1] + list(range(13)), [F * (1 - S.get('thin', 0.94) * (i / 13)) * (1.25 if i == 0 else 1) for i in range(14)]; at = lambda y: np.array([np.interp(y, [p[1] for p in stem], [p[k] for p in stem]) for k in (0, 1, 2)]); cards = []
    for w in range(W):
        t = (w + rng.random() * 0.7) / W; y = low + (0.965 - low) * t ** S.get('pack', 0.85); q = (y - low) / (0.99 - low); span = reach * (1 - q) ** S.get('taper', 0.8) * min(1, 0.55 + q * 4.5) + 0.018; n = max(3, round(S['per'] * (1 - 0.35 * q) + rng.random())); turn = rng.random() * TAU
        for k in range(n):
            a = turn + (k + 0.4 * (rng.random() - 0.5)) / n * TAU; L = span * (0.70 + 0.45 * rng.random())
            if rng.random() < S.get('gaps', 0.06): continue
            if S.get('bare'): L *= rng.random() ** 1.3 * 0.95 + 0.06          # (most of its boughs broken off short, or gone)
            c, s = math.cos(a), math.sin(a); y0 = y + rng.normal(0, 0.006); rise = S['rise'][0] + (S['rise'][1] - S['rise'][0]) * q; sag = S['sag'] * (1 - 0.6 * q); f0 = at(y0); path = lambda f, f0=f0, c=c, s=s, L=L, rise=rise, sag=sag: f0 + np.array([c * L * f, L * (rise * f - sag * f ** 1.8 + S.get('tipup', 0.12) * f ** 4), s * L * f])
            if L > 0.05:
                k0 = int(np.argmin([abs(p[1] - y0) for p in stem])); p0 = len(nodes); nodes += [path(0.0), path(0.35), path(0.75)]; par += [k0, p0, p0 + 1]; r += [0.0024 + 0.012 * L, 0.0016 + 0.006 * L, 0.0008]
            cards.append((path, L, a, q))
    N = np.asarray(nodes); par = np.asarray(par); r = np.asarray(r); kids = np.bincount(par[par >= 0], minlength=len(N)); tubes(bark, N, par, r, kids, 8, S.get('wrap', 0.05), roots(4, 0.012, 0.35), 0.0, lambda w: 0.5 + 0.5 * min(1, abs(w[1] - low) * 6 if w[1] < low else 0.35 + np.hypot(w[0], w[2]) / (reach * 0.8)))
    def hang(path, L, a, q, turn, f0, f1, wide, tilt):
        cell = int(rng.integers(4)); cu, cv = (cell & 1) * 0.5, (cell >> 1) * 0.5; flip = rng.random() < 0.5; root = path(f0); c, s = math.cos(a + turn), math.sin(a + turn); ln = L * (f1 - f0); seg = 3 if ln > 0.07 else 2; rows = []
        for i in range(seg + 1):
            f = i / seg; p = path(f0 + (f1 - f0) * f) if turn == 0 else root + np.array([c * ln * f, path(f0 + (f1 - f0) * f * 0.8)[1] - root[1] - S['sag'] * ln * 0.5 * f * f, s * ln * f]); row = []
            for e in (-1, 0, 1):
                half = ln * wide * 0.5; w = p + np.array([-s * e * half, -abs(e) * half * S.get('fold', 0.5) + tilt * e * half, c * e * half]); out = np.hypot(w[0], w[2]) / (reach * (1 - q) ** 0.8 + 0.03); nr = np.array([c * 0.55 - s * e * 0.5, 0.78 - 0.18 * abs(e), s * 0.55 + c * e * 0.5]); u = 0.5 + 0.5 * (e if not flip else -e)
                row.append(leaf.add(w, nr, (cu + 0.004 + 0.492 * u, cv + 0.496 - 0.492 * f), min(1, (0.40 + 0.62 * min(1, out) ** 1.2) * (0.80 + 0.2 * min(1, q * 2 + 0.3)))))
            rows.append(row)
        for i in range(seg):
            for e in range(2): A, B, C, D = rows[i][e], rows[i][e + 1], rows[i + 1][e], rows[i + 1][e + 1]; leaf.i += [A, C, B, B, C, D]
    if S.get('bare'): return bark, leaf, reach
    for path, L, a, q in cards:
        hang(path, L, a, q, 0, 0.16 if L > 0.06 else 0.0, 1.06, S['wide'], 0.0)
        if L > 0.055:
            for sd in (-1, 1): hang(path, L, a, q, sd * (0.62 + 0.25 * rng.random()), 0.26 + 0.12 * rng.random(), 0.86, S['wide'] * 0.95, sd * 0.1)
    for k in range(2):
        a = k * math.pi / 2; hang(lambda f, a=a: np.array([0.004 * math.cos(a) * f, 0.90 + 0.10 * f, 0.004 * math.sin(a) * f]), 0.1, a, 1.0, 0, 0.0, 1.0, 0.45, 0.0)
    P = np.asarray(leaf.p); return bark, leaf, float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 98))


# ---------------------------------------------------------------- the species
def dome(n, cy, R, rr, flat=0.8, low=None, squash=1.0, middle=True):
    """A round crown: lumps set about a middle at cy, R out, each rr across."""
    def f(rng):
        out = [(0, cy + R * 0.35, 0, rr * 1.15, flat)] if middle else []
        for i in range(n):
            a = i * 2.399963 + rng.normal(0, 0.25); u = (i + 0.5) / n; y = 1 - 1.35 * u; q = math.sqrt(max(0.0, 1 - y * y)); k = 0.88 + 0.24 * rng.random(); out.append((math.cos(a) * q * R * k, cy + y * R * squash * k, math.sin(a) * q * R * k, rr * (0.8 + 0.4 * rng.random()), flat))
        return out
    return f


def spire(cy0, cy1, R, n, rr):
    """A tall crown, widest a third of the way up."""
    def f(rng):
        out = []
        for i in range(n): u = (i + 0.5) / n; a = i * 2.399963 + rng.normal(0, 0.3); q = R * math.sin(math.pi * (0.16 + 0.8 * u)) ** 0.8 * (0.55 + 0.35 * rng.random()); out.append((math.cos(a) * q, cy0 + (cy1 - cy0) * u, math.sin(a) * q, rr * (0.8 + 0.4 * rng.random()), 0.85))
        return out
    return f


def tiers(y0, y1, R, n, rr):
    """A pine's: flat brushes of needles at odd heights, some long boughs, some short, the top rounded."""
    def f(rng):
        out = [(0, y1 - 0.02, 0, rr * 1.1, 0.7)]
        for i in range(n): u = (i + 0.5) / n; a = i * 2.399963 + rng.normal(0, 0.4); q = R * (1.06 - 0.62 * u ** 1.6) * (0.45 + 0.6 * rng.random()); out.append((math.cos(a) * q, y0 + (y1 - 0.05 - y0) * u, math.sin(a) * q, rr * (0.75 + 0.5 * rng.random()), 0.42))
        return out
    return f


def plate(n, cy, R, rr, flat=0.34):
    """A flat, spreading crown."""
    def f(rng):
        out = [(rng.normal(0, 0.05), cy + 0.03, rng.normal(0, 0.05), rr, flat)]
        for i in range(n): a = i * 2.399963 + rng.normal(0, 0.3); q = R * math.sqrt((i + 0.7) / n); out.append((math.cos(a) * q, cy - 0.10 * (q / R) ** 2 + rng.normal(0, 0.018), math.sin(a) * q, rr * (0.8 + 0.4 * rng.random()), flat))
        return out
    return f


def roots(n, rise, out, seed=0.0):
    """Buttresses at a trunk's foot."""
    return lambda y, a: 1 + out * math.exp(-y / rise) * (0.35 + 0.65 * max(0.0, math.cos(n * a + seed + 0.6 * math.sin(a))) ** 1.6)


def aerial(rng, bark, nodes, par, r):
    """A banyan's roots, hung from its boughs to the ground."""
    c = [k for k in range(len(nodes)) if 0.004 < r[k] < 0.02 and 0.24 < nodes[k][1] < 0.62 and 0.07 < np.hypot(nodes[k][0], nodes[k][2]) < 0.15]; rng.shuffle(c)
    for k in c[:16]:
        p = nodes[k]; down = rng.random() < 0.6; y1 = 0.0 if down else p[1] * (0.25 + 0.4 * rng.random()); w = 0.0042 if down else 0.0018; m = 5; prev = None; dx, dz = rng.normal(0, 0.02, 2)
        for j in range(5):
            f = j / 4; y = p[1] + (y1 - p[1]) * f; rr = w * (1 if down else 1 - 0.7 * f) * (1.5 if down and j == 4 else 1); row = [bark.add((p[0] + dx * f + math.cos(q / m * TAU) * rr, y, p[2] + dz * f + math.sin(q / m * TAU) * rr), (math.cos(q / m * TAU), 0, math.sin(q / m * TAU)), (q / m, f * 6), 0.7) for q in range(m + 1)]
            if prev:
                for q in range(m): a, b, c2, d = prev[q], prev[q + 1], row[q], row[q + 1]; bark.i += [a, c2, b, b, c2, d]
            prev = row


def limb(bark, P, r0, r1, m=6, wrap=0.05, shade=0.75):
    """A bent round piece of wood through the points P, r0 thick at its first and r1 at its last."""
    P = np.asarray(P, float); prev = None; v = 0.0; n = len(P); side = np.array([1.0, 0, 0])
    for j in range(n):
        t = P[min(j + 1, n - 1)] - P[max(0, j - 1)]; t /= np.linalg.norm(t) + 1e-9; side = side - t * side.dot(t)
        if np.linalg.norm(side) < 1e-3: side = np.array([0, 0, 1.0]) - t * t[2]
        side /= np.linalg.norm(side); other = np.cross(t, side); rr = r0 + (r1 - r0) * j / (n - 1)
        if j: v += np.linalg.norm(P[j] - P[j - 1]) / wrap
        row = [bark.add(P[j] + (side * math.cos(q / m * TAU) + other * math.sin(q / m * TAU)) * rr, side * math.cos(q / m * TAU) + other * math.sin(q / m * TAU), (q / m, v), shade) for q in range(m + 1)]
        if prev:
            for q in range(m): a, b, c, d = prev[q], prev[q + 1], row[q], row[q + 1]; bark.i += [a, b, c, b, d, c]
        prev = row


def props(n, y0, y1, out):
    """A mangrove's legs: roots that leave its trunk above the tide and arch down into the mud, forking as they come."""
    def f(rng, bark, nodes, par, r):
        T = [k for k in range(min(9, len(nodes)))]
        for i in range(n):
            a = i * 2.399963 + rng.normal(0, 0.25); y = y0 + (y1 - y0) * ((i * 0.618) % 1); k = min(T, key=lambda q: abs(nodes[q][1] - y)); p = nodes[k].copy(); d = np.array([math.cos(a), 0, math.sin(a)]); R = out * (0.55 + 0.6 * y / y1) * (0.8 + 0.4 * rng.random())
            top = p + d * R * 0.42 + np.array([0, 0.03, 0]); end = p * [1, 0, 1] + d * R + np.array([0, -0.03, 0]); path = [p * (1 - t) ** 2 + top * 2 * t * (1 - t) + end * t * t + np.array([0, 0.25 * y * math.sin(math.pi * t) ** 1.5 * (1 - t), 0]) for t in np.linspace(0, 1, 8)]
            w = 0.0062 * (0.8 + 0.5 * rng.random()); limb(bark, path, w * 1.15, w * 0.8)
            if rng.random() < 0.7:
                q = path[4]; b = a + (0.7 if rng.random() < 0.5 else -0.7); e = q * [1, 0, 1] + np.array([math.cos(b), 0, math.sin(b)]) * R * 0.45 + np.array([0, -0.03, 0]); limb(bark, [q * (1 - t) + e * t + np.array([0, 0.18 * q[1] * math.sin(math.pi * t), 0]) for t in np.linspace(0, 1, 6)], w * 0.8, w * 0.6)
    return f


def pegs(n, R):
    """The breathing roots of another kind: pegs standing out of the mud all round it."""
    def f(rng, bark, nodes, par, r):
        for i in range(n): a = i * 2.399963; q = 0.03 + R * math.sqrt((i + 0.5) / n) * (0.8 + 0.4 * rng.random()); h = 0.018 + 0.035 * rng.random(); x, z = math.cos(a) * q, math.sin(a) * q; limb(bark, [(x, -0.01, z), (x + rng.normal(0, 0.003), h * 0.6, z + rng.normal(0, 0.003)), (x + rng.normal(0, 0.004), h, z)], 0.0026, 0.0008, 4)
    return f


SPECIES = {
    # the mango: a dense dark dome on a short trunk
    'mango': dict(seed=11, leaves=('LeafSet022', 'down', 4), spray=dict(n=7, size=0.15, out=0.8, tone=(0.50, 0.52, 0.26), young=0.3), limbs=5, bark=('bark_brown_02', 1.0, 0.9, (1, 1, 1)), lumps=dome(13, 0.57, 0.28, 0.165), points=1500, bole=0.20, foot=0.030, kill=0.034, step=0.024, cards=620, size=0.108, flare=roots(5, 0.03, 0.6), round=0.1),
    # the jack and the peepal: heart-shaped leaves, a broad, airy crown
    'peepal': dict(seed=23, leaves=('LeafSet004', 'down', None), spray=dict(n=7, size=0.13, out=0.95, tone=(1.25, 1.2, 1.2), young=0.2), bark=('japanese_zelkova_bark', 1.0, 0.62, (0.95, 1, 0.94)), lumps=dome(14, 0.59, 0.31, 0.15), points=1600, limbs=6, bole=0.15, foot=0.044, kill=0.034, step=0.024, cards=640, size=0.108, flare=roots(7, 0.05, 1.1), extra=aerial, round=0.1),
    # the rainforest's giants: a long clean bole on buttresses, the crown in heads high up
    'jungle': dict(seed=31, leaves=('LeafSet018', 'down', None), spray=dict(n=8, size=0.12, out=0.85, tone=(0.24, 0.34, 0.20), young=0.15, per=9), bark=('japanese_zelkova_bark', 1.0, 0.62, (0.95, 1, 0.94)), limbs=5, lumps=dome(11, 0.80, 0.185, 0.10, 0.75, squash=0.62), points=1500, bole=0.50, foot=0.017, kill=0.021, step=0.017, reach=0.16, cards=620, size=0.072, flare=roots(6, 0.055, 2.3), low=0.5, up=0.2, wob=0.004, round=0.1),
    'jungle2': dict(seed=47, leaves=('LeafSet003', 'down', None), spray=dict(n=8, size=0.115, out=0.9, tone=(0.95, 1.02, 0.80), young=0.2, per=8), bark=('japanese_camphor_bark', 1.0, 0.42, (0.86, 1, 1.08)), limbs=4, lumps=dome(10, 0.74, 0.17, 0.095, 0.95, squash=1.05), points=1500, bole=0.44, foot=0.016, kill=0.022, step=0.017, reach=0.16, cards=620, size=0.074, flare=roots(4, 0.06, 1.7, 0.8), low=0.42, up=0.25, wob=0.006, round=0.1),
    # rubber, and the estates' shade trees: slim, upright
    'rubber': dict(seed=53, leaves=('LeafSet024', 'down', None), spray=dict(n=7, size=0.13, out=0.95, tone=(0.75, 0.82, 0.7), young=0.2), bark=('japanese_camphor_bark', 1.0, 0.42, (0.86, 1, 1.08)), lumps=spire(0.40, 0.90, 0.14, 13, 0.095), points=1300, bole=0.33, leader=0.84, foot=0.0135, kill=0.027, step=0.02, reach=0.16, cards=520, size=0.085, low=0.33, up=0.22, round=0.1),
    # the northern woods. The pine: a long bare stem, its needles in brushes on a few crooked boughs high up
    'pine': dict(seed=71, needles=dict(tone=(0.080, 0.128, 0.046), tuft=True, length=0.082, n=4), bark=('pine_bark', 1.0, 0.95, (1.12, 1, 0.9)), limbs=0, lumps=tiers(0.50, 0.95, 0.165, 13, 0.075), points=1100, bole=0.46, leader=0.93, foot=0.0128, kill=0.024, step=0.018, reach=0.16, cards=620, size=0.084, low=0.42, up=0.05, wob=0.004, lift=0.25, flat=1.0, droop=0.05, wrap=0.05, round=0.1),
    'pine2': dict(seed=83, needles=dict(tone=(0.068, 0.116, 0.046), tuft=True, length=0.078, n=5), bark=('pine_bark', 1.0, 0.95, (1.12, 1, 0.9)), limbs=0, lumps=tiers(0.34, 0.96, 0.15, 17, 0.07), points=1200, bole=0.30, leader=0.95, foot=0.0135, kill=0.024, step=0.018, reach=0.16, cards=640, size=0.080, low=0.3, up=0.05, wob=0.003, lift=0.25, flat=1.0, droop=0.05, wrap=0.05, round=0.1),
    # the spruce: a tall narrow spire, boughs hanging; the fir broader, its boughs level
    'spruce': dict(seed=91, conifer=True, leaves=('LeafSet019', 'right', None), spray=dict(n=8, size=0.33, out=0.62, tone=(0.62, 0.60, 0.50), layers=1, per=3, pair=True), bark=('pine_bark', 1.0, 0.62, (0.92, 1, 1.02)), foot=0.0125, low=0.06, whorls=34, per=6, spread=0.155, rise=(-0.05, 0.42), sag=0.50, wide=0.62, fold=0.62, tipup=0.2, taper=0.86, round=0.12),
    'fir': dict(seed=97, conifer=True, leaves=('LeafSet019', 'right', None), spray=dict(n=8, size=0.33, out=0.70, tone=(0.80, 0.78, 0.50), layers=1, per=3, pair=True), bark=('bark_platanus', 1.0, 1.1, (0.95, 1, 1.02)), foot=0.0135, low=0.09, whorls=27, per=6, spread=0.215, rise=(0.10, 0.62), sag=0.34, wide=0.70, fold=0.4, tipup=0.1, taper=0.80, gaps=0.1, round=0.12),
    # a dead one, its needles long gone, most of its boughs broken, its top snapped off
    'snag': dict(seed=127, conifer=True, bare=True, leaves=None, bark=('pine_bark', 1.0, 1.7, (0.56, 0.80, 1.06)), foot=0.0175, thin=0.72, wob=0.012, low=0.16, whorls=20, per=4, spread=0.17, rise=(-0.12, 0.25), sag=0.35, taper=0.5, gaps=0.42, wrap=0.06, round=0.12),
    # the birch: a white stem, fine hanging twigs, small bright leaves
    'birch': dict(seed=101, leaves=('LeafSet014', 'down', None), spray=dict(n=9, size=0.085, out=0.8, tone=(0.52, 0.62, 0.34), young=0.15, per=10, layers=2), bark=('birch_0_color.webp', 1.0), limbs=0, lumps=spire(0.36, 0.93, 0.17, 14, 0.09), points=1200, bole=0.30, leader=0.93, foot=0.0110, kill=0.027, step=0.019, reach=0.16, cards=520, size=0.100, low=0.3, up=0.22, droop=0.62, lift=-0.12, flat=0.35, mess=0.34, wrap=0.045, shade=0.12, round=0.1),
    # and an oak among them, where the woods open
    'oak': dict(seed=113, leaves=('LeafSet016', 'down', None), spray=dict(n=7, size=0.13, out=0.9, tone=(0.42, 0.50, 0.30), young=0.2), bark=('jolcham_oak_bark_01', 1.0, 1.0, (1, 1, 1)), limbs=5, lumps=dome(13, 0.58, 0.29, 0.16), points=1500, bole=0.22, foot=0.030, kill=0.034, step=0.024, cards=600, size=0.105, flare=roots(5, 0.03, 0.5), round=0.1),
    # the mangroves: low and dense on their arching legs; and a taller one, its breathing roots standing in the mud about it
    'mangrove': dict(seed=151, leaves=('LeafSet024', 'down', None), spray=dict(n=7, size=0.13, out=0.95, tone=(0.55, 0.70, 0.42), young=0.15), bark=('japanese_zelkova_bark', 1.0, 0.62, (0.95, 1, 0.94)), limbs=5, lumps=dome(13, 0.66, 0.27, 0.15, 0.8), points=1500, bole=0.36, foot=0.0165, kill=0.034, step=0.024, cards=600, size=0.115, low=0.4, lean=0.05, wob=0.016, extra=props(17, 0.07, 0.34, 0.30), round=0.1),
    'mangrove2': dict(seed=163, leaves=('LeafSet022', 'down', 4), spray=dict(n=7, size=0.13, out=0.9, tone=(0.46, 0.58, 0.34), young=0.2), bark=('bark_platanus', 1.0, 1.1, (0.95, 1, 1.02)), limbs=4, lumps=spire(0.38, 0.92, 0.19, 13, 0.115), points=1400, bole=0.32, foot=0.0195, kill=0.030, step=0.022, cards=560, size=0.100, low=0.32, wob=0.014, flare=roots(5, 0.03, 0.8), extra=pegs(70, 0.42), round=0.1),
    # the plains'. The baobab: a cask of a trunk, a few short crooked boughs at the top of it; the fever tree, its bark yellow
    'baobab': dict(seed=179, leaves=('LeafSet016', 'down', None), spray=dict(n=7, size=0.13, out=0.9, tone=(0.50, 0.56, 0.30), young=0.2), bark=('bark_platanus', 1.0, 1.25, (1.08, 1, 0.94)), limbs=8, lumps=plate(13, 0.86, 0.36, 0.105, 0.6), points=900, bole=0.50, foot=0.085, power=1.75, tip=0.0016, kill=0.040, step=0.026, cards=300, size=0.095, low=0.6, wob=0.008, wrap=0.13, sides=16, flare=roots(6, 0.05, 0.35), round=0.1),
    'fever': dict(seed=191, leaves=None, spray=dict(tone=(0.10, 0.15, 0.045)), limbs=5, bark=('fever_tree_bark', 1.0, 1.0, (1, 1, 1)), lumps=plate(14, 0.82, 0.36, 0.17, 0.5), points=1400, bole=0.30, foot=0.0175, kill=0.036, step=0.026, cards=560, size=0.125, up=0.08, wob=0.012, flat=1.2, droop=0.12, low=0.5, mess=0.2, dark=0.5, shade=0.2, round=0.1),
    # the babul: a flat crown of fine leaves on dark, crooked boughs
    'acacia': dict(seed=61, leaves=None, spray=dict(tone=(0.085, 0.125, 0.04)), limbs=5, bark=('bark_platanus', 1.0, 1.35, (1, 1, 1)), lumps=plate(15, 0.80, 0.50, 0.20, 0.42), points=1500, bole=0.16, foot=0.026, kill=0.040, step=0.028, cards=620, size=0.145, up=0.03, wob=0.02, lean=0.05, flat=1.3, droop=0.12, low=0.4, mess=0.2, dark=0.5, shade=0.2, round=0.1),
}


def main(scans, out, names):
    for name in names or SPECIES:
        S = SPECIES[name]; rng = np.random.default_rng(S['seed']); T = 512; tiles = []
        # (SHAPE=1: their sprays as they are already, grown anew alone)
        for _ in range(0 if os.environ.get('SHAPE') or S.get('bare') else 4):
            if S.get('needles'): tiles.append(needles(rng, T, **S['needles']))
            elif S['leaves']: lv = LV.setdefault(S['leaves'][0], cut(os.path.join(scans, 'set', S['leaves'][0]), S['leaves'][1], S['leaves'][2])); tiles.append(leafy(rng, lv, T, **S['spray']))
            else: tiles.append(feathery(rng, T, **S['spray']))
        sheet = lambda i: np.concatenate([np.concatenate([tiles[0][i], tiles[1][i]], 1), np.concatenate([tiles[2][i], tiles[3][i]], 1)], 0)
        if tiles: Image.fromarray(sheet(0)).save(os.path.join(out, f'{name}_leaf_color.webp'), quality=84, alpha_quality=90, method=5); Image.fromarray(sheet(1)).resize((512, 512), Image.LANCZOS).save(os.path.join(out, f'{name}_leaf_normal.webp'), quality=82, method=5)
        b, _, gain, cast = (*S['bark'], 1.0, (1, 1, 1))[:4] if len(S['bark']) < 4 else S['bark']; wood = os.path.join(scans, 'bark', b); own = b.endswith('.webp'); hue = b if own else f"bark_{b}_{round(gain * 100)}{''.join(str(round(c * 10)) for c in cast)}_color.webp"          # (each shade of a bark a picture of its own)
        if not own:
            c = np.asarray(Image.open(os.path.join(wood, 'diff.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS), float) / 255; c = Image.fromarray((np.clip(c ** 2.2 * gain * np.asarray(cast), 0, 1) ** (1 / 2.2) * 255).astype('uint8')); c.save(os.path.join(out, hue), quality=82, method=5); Image.open(os.path.join(wood, 'nor_gl.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(out, f'bark_{b}_normal.webp'), quality=82, method=5)
        bark, leaf, reach = (conifer if S.get('conifer') else build)(np.random.default_rng(S['seed'] + 1000), S); high = max(p[1] for p in leaf.p + bark.p); data, info = bytearray(), {'name': name, 'height': 1, 'radius': round(reach / high, 4), 'round': S.get('round', 0.62), 'groups': []}
        for kind, m, extra in (('bark', bark, {'map': hue, 'normalMap': b.replace('color', 'normal') if own else f'bark_{b}_normal.webp', 'mapSize': [512, 512]}), ('leaf', leaf, {'map': f'{name}_leaf_color.webp', 'normalMap': f'{name}_leaf_normal.webp', 'mapSize': [1024, 1024], 'alphaCutoff': 0.35})):
            if not m.p: continue
            g = {'kind': kind, 'vertices': len(m.p), 'indices': len(m.i)}
            for key, arr in (('position', (np.asarray(m.p) / high).astype('f4')), ('normal', np.clip(np.round(np.asarray(m.n) * 127), -127, 127).astype('i1')), ('uv', np.asarray(m.u, float).astype('f4')), ('ao', np.clip(np.asarray(m.ao) * 255, 0, 255).astype('u1')), ('index', np.asarray(m.i, 'u2'))):
                data.extend(b'\0' * (-len(data) % 4)); g[key] = len(data); data.extend(arr.tobytes())
            info['groups'].append({**g, **extra})
        data.extend(b'\0' * (-len(data) % 4)); open(os.path.join(out, name + '.bin'), 'wb').write(data); json.dump(info, open(os.path.join(out, name + '.json'), 'w'), indent=1)
        a = np.zeros(1) if S.get('bare') else np.asarray(Image.open(os.path.join(out, f'{name}_leaf_color.webp')))[..., 3]; print(f"{name}: bark {len(bark.i) // 3}, leaves {len(leaf.i) // 3} triangles, reach {reach / high:.2f}, sprays {(a > 90).mean() * 100:.0f}% covered")


LV = {}
main(sys.argv[1], sys.argv[2], sys.argv[3:])
