#!/usr/bin/env python3
"""Make the frozen north's trees (render/Vegetation.js TREE_SETS.frost), in the game's own tree format (tools/trees.py).

usage: python3 tools/snowtrees.py public/assets/trees

Nothing is downloaded: the boughs' pictures are painted here (needles on twigs on a rib, snow lying along them), and the
spruce and the fir are built of them, whorl over whorl, each bough folded down along its rib and hanging under its load.
The birch is Ashwood's (birch.bin) with bare, frosted twigs in place of its leaves. Needs numpy and Pillow.
"""
import json, math, os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, SS = 1024, 512, 2


def bough(rng, load):
    """A bough from its foot at the left to its tip at the right, seen from above; load: how much snow lies on it, 0-1."""
    w, h = W * SS, H * SS
    green, snow = Image.new('RGBA', (w, h)), Image.new('L', (w, h))
    dg, ds = ImageDraw.Draw(green), ImageDraw.Draw(snow)
    needles = []
    def twig(x, y, a, length, thick):
        n = max(3, int(length / (9 * SS))); px, py = x, y
        for i in range(n):
            t = (i + 1) / n; a += rng.normal(0, 0.035)
            nx, ny = px + math.cos(a) * length / n, py + math.sin(a) * length / n
            dg.line([px, py, nx, ny], fill=(74, 56, 42, 255), width=max(2, int(thick * (1 - 0.7 * t))))
            for k in range(11):
                q = rng.random(); bx, by = px + (nx - px) * q, py + (ny - py) * q
                s = 1 if k & 1 else -1; na = a + s * (0.62 + 0.35 * rng.random()); nl = (19 + 11 * rng.random()) * SS * (1 - 0.35 * t)
                needles.append((bx, by, bx + math.cos(na) * nl, by + math.sin(na) * nl))
            if rng.random() < load * (1.02 - 0.42 * t):
                r = (7 + 9 * rng.random()) * SS * (1 - 0.45 * t) * (0.6 + 0.6 * load)
                ds.ellipse([nx - r * 1.35, ny - r, nx + r * 1.35, ny + r], fill=255)
            px, py = nx, ny
    mid = h / 2
    twig(0, mid, 0, w * 0.985, 9 * SS)
    k = 0
    for u in np.linspace(0.035, 0.93, 25):
        for s in (-1, 1):
            uu = u + 0.018 * s + rng.normal(0, 0.006)
            length = h * 0.56 * min(1, 0.45 + uu * 2.6) * (1 - uu ** 2.2) ** 0.8 * (0.86 + 0.24 * rng.random())
            a = s * (1.02 - 0.42 * uu)
            twig(uu * w, mid, a, length, 5 * SS)
            # side twiglets, forward along it
            for v in (0.35, 0.6, 0.8):
                x, y = uu * w + math.cos(a) * length * v, mid + math.sin(a) * length * v
                twig(x, y, a - s * 0.55, length * 0.36 * (1.1 - v), 3 * SS)
            k += 1
    for x0, y0, x1, y1 in needles:
        c = rng.random(); col = (int(26 + 30 * c), int(47 + 36 * c), int(37 + 20 * c), 255)
        dg.line([x0, y0, x1, y1], fill=col, width=2 * SS)
    # the snow, run together in lumps, bluer and greyer towards its edges, where it rounds over
    m = snow.filter(ImageFilter.GaussianBlur(5 * SS)); a = np.asarray(m, float) / 255
    lump = np.asarray(Image.fromarray((rng.random((h // 24, w // 24)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255
    k = np.clip((a + 0.22 * (lump - 0.5) - 0.4) * 5, 0, 1); deep = np.clip((np.asarray(snow.filter(ImageFilter.GaussianBlur(11 * SS)), float) / 255 - 0.35) * 2, 0, 1)
    g = np.asarray(green, float); out = np.zeros((h, w, 4))
    col = np.stack([168 + 62 * deep, 182 + 52 * deep, 203 + 38 * deep], -1) * (0.93 + 0.1 * lump[..., None])
    out[..., :3] = g[..., :3] * (1 - k[..., None]) + col * k[..., None]
    out[..., 3] = np.maximum(g[..., 3], k * 255)
    return shrink(out)


def blur(v, r):
    """The mean over a box r either way."""
    for ax in (0, 1):
        n = v.shape[ax]; c = np.concatenate([np.zeros_like(np.take(v, [0], ax)), np.cumsum(v, ax, dtype=float)], ax); i = np.arange(n); lo, hi = np.maximum(0, i - r), np.minimum(n, i + r + 1)
        v = (np.take(c, hi, ax) - np.take(c, lo, ax)) / (hi - lo).reshape((-1, 1, 1) if ax == 0 else (1, -1, 1))
    return v


def shrink(out):
    """To the picture's own size, the colour carried a little past its edges (no dark fringe where it is seen small)."""
    h, w = out.shape[:2]
    a = out[..., 3:4] / 255; rgb = out[..., :3] * a
    f = lambda v: np.asarray([np.asarray(Image.fromarray(v[..., i].astype('float32')).resize((w // SS, h // SS), Image.BOX)) for i in range(v.shape[2])]).transpose(1, 2, 0)
    A, C = f(a), f(rgb); full = C / np.maximum(A, 1e-3)
    fill, wt = C.copy(), A.copy()
    for r in (2, 6, 16, 40):
        b = lambda v: blur(v, r)
        bw = b(A); cand = b(C) / np.maximum(bw, 1e-4); need = (wt < 0.02) & (bw > 1e-3)
        fill = np.where(need, cand, fill); wt = np.where(need, 1, wt)
    col = np.where(A > 0.02, full, fill)
    return np.concatenate([np.clip(col, 0, 255), np.clip(A * 255, 0, 255)], -1).astype('uint8')


def twigs(rng):
    """A birch's bare branch with rime on it, laid as its leafy one is: from the top left corner down to the right."""
    n = 1024 * SS; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); frost = Image.new('RGBA', (n, n)); f = ImageDraw.Draw(frost)
    def grow(x, y, a, length, thick, depth):
        steps = max(4, int(length / (14 * SS))); a0 = a
        for i in range(steps):
            t = i / steps; a += rng.normal(0, 0.07) + 0.06 * (a0 - a)
            nx, ny = x + math.cos(a) * length / steps, y + math.sin(a) * length / steps
            wd = max(2 * SS, int(thick * (1 - 0.65 * t))); d.line([x, y, nx, ny], fill=(104, 88, 82, 255), width=wd)
            f.line([x, y - wd * 0.42, nx, ny - wd * 0.42], fill=(214, 224, 236, 255), width=max(1, int(wd * 0.45)))
            if depth and i > 1 and rng.random() < (0.62 if depth > 1 else 0.5):
                s = 1 if rng.random() < 0.5 else -1
                grow(nx, ny, a + s * (0.45 + 0.35 * rng.random()), length * (0.34 + 0.2 * rng.random()) * (1.1 - t), thick * 0.55, depth - 1)
            x, y = nx, ny
    grow(0, 0, 0.78, n * 1.12, 17 * SS, 3)
    im.alpha_composite(frost)
    return shrink(np.asarray(im, float))


class Mesh:
    def __init__(self): self.p, self.n, self.u, self.i = [], [], [], []
    def add(self, p, n, u):
        self.p.append(p); self.n.append(n); self.u.append(u); return len(self.p) - 1


def conifer(rng, reach, whorls, per, low, sweep, droop):
    """A trunk (bark), and its boughs (leaf): reach: its crown's half width at the foot, its height 1; low: where it starts."""
    bark, leaf = Mesh(), Mesh()
    N = 9; ys = [0, 0.02, 0.08, 0.3, 0.6, 0.85, 0.99]; r0 = 0.0135
    for j, y in enumerate(ys):
        r = r0 * (1.5 if j == 0 else 1.15 if j == 1 else 1) * (1 - 0.93 * y)
        for k in range(N + 1):
            a = k / N * 2 * math.pi; bark.add((math.cos(a) * r, y, math.sin(a) * r), (math.cos(a), 0.05, math.sin(a)), (k / N, y * 9))
    for j in range(len(ys) - 1):
        for k in range(N): a = j * (N + 1) + k; b = a + N + 1; bark.i += [a, b, a + 1, a + 1, b, b + 1]
    for w in range(whorls):
        t = w / (whorls - 1); y = low + (0.97 - low) * t ** 0.8; n = max(4, round(per * (1 - 0.35 * t)))
        span = reach * (1 - (y - low) / (0.97 - low)) ** 0.86 * (0.88 + 0.24 * rng.random()) + 0.021; turn = rng.random() * 6.28
        for k in range(n):
            a = turn + (k + 0.35 * (rng.random() - 0.5)) / n * 2 * math.pi; L = span * (0.8 + 0.36 * rng.random()); y0 = y + 0.012 * (rng.random() - 0.5)
            half = L * (0.36 + 0.05 * rng.random()) + 0.008; v0 = 0.5 if rng.random() < 0.6 else 0.0
            c, s = math.cos(a), math.sin(a); fold = 0.62 + 0.25 * rng.random(); rise = 0.30 * t - 0.02
            S = 4 if L > 0.05 else 2; rows = []
            for q in range(S + 1):
                f = q / S; out = L * f * (1 - 0.08 * f); down = L * (rise * f - droop * f ** 1.7 + sweep * f ** 4)
                row = []
                for e in (-1, 0, 1):
                    wd = half * e; lift = -abs(e) * half * fold
                    x, z, yy = c * out - s * wd * 0.92, s * out + c * wd * 0.92, y0 + down + lift
                    # (the crown's own roundness, more than the card's face: soft light over the whole tree)
                    nx, nz, ny = c * 0.62 - s * e * 0.45, s * 0.62 + c * e * 0.45, 0.72 - 0.2 * abs(e)
                    m = math.sqrt(nx * nx + ny * ny + nz * nz); row.append(leaf.add((x, yy, z), (nx / m, ny / m, nz / m), (0.004 + 0.992 * f, v0 + 0.004 + 0.492 * (e + 1) / 2)))
                rows.append(row)
            for q in range(S):
                for e in range(2): A, B, C, D = rows[q][e], rows[q][e + 1], rows[q + 1][e], rows[q + 1][e + 1]; leaf.i += [A, C, B, B, C, D]
    # its leader
    for k in range(2):
        a = k * math.pi / 2 + 0.4; c, s = math.cos(a) * 0.012, math.sin(a) * 0.012
        ids = [leaf.add((c * e, y, s * e), (0, 1, 0), (u, 0.5 + 0.25 + 0.2 * e)) for y, u in ((0.94, 0.2), (1.0, 0.99)) for e in (-1, 1)]
        leaf.i += [ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]]
    return bark, leaf


def write(out, name, radius, groups):
    data, info = bytearray(), {'name': name, 'height': 0.05, 'radius': radius, 'groups': []}
    for kind, m, extra in groups:
        g = {'kind': kind, 'vertices': len(m.p), 'indices': len(m.i)}
        for key, arr in (('position', np.asarray(m.p, 'f4')), ('normal', np.clip(np.round(np.asarray(m.n) * 127), -127, 127).astype('i1')), ('uv', np.asarray(m.u, 'f4')), ('index', np.asarray(m.i, 'u2'))):
            data.extend(b'\0' * (-len(data) % 4)); g[key] = len(data); data.extend(arr.tobytes())
        info['groups'].append({**g, **extra})
    data.extend(b'\0' * (-len(data) % 4))
    open(os.path.join(out, name + '.bin'), 'wb').write(data); json.dump(info, open(os.path.join(out, name + '.json'), 'w'), indent=1)
    print(name, sum(len(m.i) // 3 for _, m, _ in groups), 'triangles')


def main(out):
    rng = np.random.default_rng(7)
    pic = np.concatenate([bough(rng, 0.36), bough(rng, 0.56)], 0)
    Image.fromarray(pic).save(os.path.join(out, 'snowbough_color.webp'), quality=88, method=6)
    Image.fromarray(twigs(np.random.default_rng(12))).save(os.path.join(out, 'snowbirch_1_color.webp'), quality=88, method=6)
    B = {'map': 'spruce_0_color.webp', 'mapSize': [256, 512], 'normalMap': 'spruce_0_normal.webp'}; F = {'map': 'snowbough_color.webp', 'mapSize': [W, 2 * H], 'alphaCutoff': 0.35}
    b, l = conifer(np.random.default_rng(3), 0.155, 27, 7, 0.07, 0.10, 0.62); write(out, 'snowspruce', 0.15, [('bark', b, B), ('leaf', l, F)])
    b, l = conifer(np.random.default_rng(5), 0.225, 21, 8, 0.05, 0.16, 0.50); write(out, 'snowfir', 0.21, [('bark', b, B), ('leaf', l, F)])
    d = json.load(open(os.path.join(out, 'birch.json'))); d['name'] = 'snowbirch'
    for g in d['groups']:
        if g['kind'] == 'leaf': g['map'] = 'snowbirch_1_color.webp'; g.pop('normalMap', None); g['alphaCutoff'] = 0.3
    json.dump(d, open(os.path.join(out, 'snowbirch.json'), 'w'), indent=1); shutil.copyfile(os.path.join(out, 'birch.bin'), os.path.join(out, 'snowbirch.bin'))


main(sys.argv[1])
