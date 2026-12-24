#!/usr/bin/env python3
"""VETTA's logo, drawn: the eye (a Kathakali dancer's, painted for the stage, with a wheel for its iris) and the word, in
letters of its own, with the Malayalam for it. Writes public/icons/*.svg; icons.mjs beside this makes the .png and .ico.

  python tools/brand/logo.py AnekMalayalam.ttf      (fonts.google.com/specimen/Anek+Malayalam, SIL OFL; needs uharfbuzz, fonttools)
"""
import math, os, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/icons')
RED, GOLD, CREAM, INK, GREEN, DEEP = '#ee2b2f', '#ffb52e', '#fff4e0', '#0a0507', '#0f8f4f', '#075c33'

def lettering(font, text, wght=800, wdth=100):
    """a word as one outline, shaped as it's written: (path, left, top, right, bottom), y down, 1000 to the em"""
    import uharfbuzz as hb
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    import tempfile
    f = TTFont(font); f = instantiateVariableFont(f, {'wght': wght, 'wdth': wdth}) if 'fvar' in f else f; t = tempfile.NamedTemporaryFile(suffix='.ttf', delete=False).name; f.save(t)
    face = hb.Face(hb.Blob.from_file_path(t)); F = hb.Font(face); b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(F, b)
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    G = f.getGlyphSet(); order = f.getGlyphOrder(); k = 1000 / f['head'].unitsPerEm; pen = SVGPathPen(G, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); box = BoundsPen(G); x = 0
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        T = (k, 0, 0, -k, (x + p.x_offset) * k, -p.y_offset * k); g = G[order[i.codepoint]]; g.draw(TransformPen(pen, T)); g.draw(TransformPen(box, T)); x += p.x_advance
    os.unlink(t); return pen.getCommands(), *box.bounds

def wheel(cx, cy, r, rim=RED, spoke=INK, hub=GOLD, plain=False):
    """the iris: a tyre's edge, five split spokes, a hub that shines"""
    s = [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{INK}"/>', f'<circle cx="{cx}" cy="{cy}" r="{r * 0.86:.1f}" fill="{rim}"/>']
    for i in range(0 if plain else 5):
        a = math.radians(-90 + 72 * i)
        for d in (-1, 1):
            q = a + d * math.radians(9.5); n = (math.cos(q + math.pi / 2), math.sin(q + math.pi / 2)); w0, w1 = r * 0.045, r * 0.075; p = [(cx + math.cos(a) * r * 0.2 + n[0] * w0, cy + math.sin(a) * r * 0.2 + n[1] * w0), (cx + math.cos(q) * r * 0.88 + n[0] * w1, cy + math.sin(q) * r * 0.88 + n[1] * w1), (cx + math.cos(q) * r * 0.88 - n[0] * w1, cy + math.sin(q) * r * 0.88 - n[1] * w1), (cx + math.cos(a) * r * 0.2 - n[0] * w0, cy + math.sin(a) * r * 0.2 - n[1] * w0)]
            s.append('<path d="M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + f'Z" fill="{spoke}"/>')
    s += [f'<circle cx="{cx}" cy="{cy}" r="{r * (0.44 if plain else 0.36):.1f}" fill="{spoke}"/>', f'<circle cx="{cx}" cy="{cy}" r="{r * 0.12:.1f}" fill="{hub}"/>', f'<circle cx="{cx - r * 0.3:.1f}" cy="{cy - r * 0.42:.1f}" r="{r * 0.13:.1f}" fill="{CREAM}"/>']
    return ''.join(s)

def eye(small=False):
    """in a box of 512: the brow drawn down to the nose, the lid low over the wheel, the kohl swept out to the temple
    (small: no brow, the wheel bigger and plainer - what can still be told at 16 to 32 points)"""
    kohl = 'M26 330C70 262 142 196 236 176C322 160 398 190 440 236C462 230 484 212 502 178C504 246 476 300 424 330C374 376 316 398 248 396C160 394 82 372 26 330Z'
    white = 'M78 326C122 278 180 240 246 228C312 218 368 240 404 286C362 336 308 360 246 360C178 360 122 348 78 326Z'
    brow = 'M30 262C50 206 120 138 216 104C316 70 424 84 500 122C424 118 344 124 262 152C178 180 104 232 74 280C56 284 40 278 30 262Z'
    iris = wheel(250, 290, 92 if small else 82, plain=small)
    return f'{"" if small else f"""<path d="{brow}" fill="{INK}"/>"""}<path d="{kohl}" fill="{INK}"/><path d="{white}" fill="{CREAM}"/><defs><clipPath id="w"><path d="{white}"/></clipPath></defs><g clip-path="url(#w)"><path d="M78 326C122 278 180 240 246 228C312 218 368 240 404 286L400 262C340 200 150 214 78 300Z" fill="{RED}" opacity="0.35"/>{iris}</g>'

def tile(rx=112, scale=0.88, small=False):
    k = scale; cy = 288 if small else 236
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="g" cx="0.46" cy="0.4" r="0.82"><stop offset="0" stop-color="#1cbc6b"/><stop offset="0.5" stop-color="{GREEN}"/><stop offset="1" stop-color="{DEEP}"/></radialGradient></defs><rect width="512" height="512" rx="{rx}" fill="url(#g)"/><g transform="translate({256 - 264 * k:.1f} {256 - cy * k:.1f}) scale({k})">{eye(small)}</g></svg>'

def word(x=0, y=0, h=100):
    """V E T T A: one hand's heavy slanted strokes, the Ts under one bar, the A a V turned over, one cut through them all"""
    P = [[(0, 0), (29, 0), (53, 64), (77, 0), (106, 0), (67, 100), (39, 100)],
         [(116, 0), (182, 0), (182, 22), (143, 22), (143, 39), (176, 39), (176, 60), (143, 60), (143, 78), (182, 78), (182, 100), (116, 100)],
         [(191, 0), (333, 0), (333, 23), (309, 23), (309, 100), (281, 100), (281, 23), (243, 23), (243, 100), (215, 100), (215, 23), (191, 23)],
         [(357, 0), (385, 0), (424, 100), (395, 100), (371, 36), (347, 100), (318, 100)]]
    sk = math.tan(math.radians(11)); k = h / 100
    return ''.join('M' + 'L'.join(f'{x + (a + (100 - b) * sk) * k:.1f} {y + b * k:.1f}' for a, b in p) + 'Z' for p in P), (424 + 100 * sk) * k

def spaced(font, text, size, gap, **kw):
    """a line of capitals set wide: (its outlines, how long)"""
    out, x = '', 0
    for c in text:
        if c == ' ': x += size * 0.32 + gap; continue
        d, l, t, r, b = lettering(font, c, **kw); k = size / 1000; out += f'<path transform="translate({x - l * k:.1f} 0) scale({k:.4f})" d="{d}"/>'; x += (r - l) * k + gap
    return out, x - gap

def logo(font, ink=CREAM):
    """the word, KANNUR NIGHTS beneath it, and the Malayalam in red at the end of that line"""
    W, w = word(0, 0, 200); d, l, t, r, b = lettering(font, 'വേട്ട'); k = 122 / (b - t); mw = (r - l) * k; end = w - 34; sub, n = spaced(font, 'KANNUR NIGHTS', 62, 10.5, wght=700); room = end - mw - 34 - 24
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 {w + 8:.0f} 356" role="img" aria-label="VETTA: Kannur Nights"><defs><mask id="c"><rect x="-20" y="-20" width="{w + 60:.0f}" height="260" fill="#fff"/><path d="M-20 160L{w + 40:.0f} 70L{w + 40:.0f} 78L-20 170Z" fill="#000"/></mask><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4a3d"/><stop offset="1" stop-color="#d8141f"/></linearGradient></defs><path d="{W}" fill="{ink}" mask="url(#c)"/><g fill="{GOLD}" transform="translate(24 286) scale({min(1.25, room / n):.4f}) skewX(-11)">{sub}</g><path transform="translate({end - mw:.1f} {224 - t * k:.1f}) scale({k:.4f}) translate({-l:.1f} 0)" d="{d}" fill="url(#r)"/></svg>'

if __name__ == '__main__':
    font = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
    for name, svg in {'icon': tile(), 'icon-small': tile(scale=0.98, small=True, rx=96), 'icon-maskable': tile(rx=0, scale=0.68), 'logo': logo(font)}.items(): open(f'{OUT}/{name}.svg', 'w').write(svg)
