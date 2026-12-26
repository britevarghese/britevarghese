#!/usr/bin/env python3
"""The letters on the desert's number plates as outlines (src/render/plateGlyphs.js), so that a plate looks the same on any
machine, with no font to load: digits and capitals from Barlow Condensed (public/assets/fonts), the emirates' names in
Arabic from Noto Kufi Arabic, shaped as they are written (right to left, the letters joined). Both fonts: SIL OFL 1.1.

usage: python3 tools/plateglyphs.py <barlow-condensed-700-latin.woff2> <noto-kufi-arabic-arabic-700-normal.woff2>
Needs fonttools, brotli and uharfbuzz.
"""
import io, json, os, sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen


def open_font(path):
    f = TTFont(path); f.flavor = None; b = io.BytesIO(); f.save(b); return f, hb.Font(hb.Face(b.getvalue()))


def outline(f, h, text, rtl=False):
    """[advance, path]: baseline at y 0, y down, one em high 1000."""
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    if rtl: buf.direction = 'rtl'; buf.script = 'Arab'; buf.language = 'ar'
    hb.shape(h, buf); gs, order, k, x = f.getGlyphSet(), f.getGlyphOrder(), 1000 / f['head'].unitsPerEm, 0
    pen = SVGPathPen(gs, ntos=lambda v: str(round(v)))
    for i, p in zip(buf.glyph_infos, buf.glyph_positions):
        gs[order[i.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, (x + p.x_offset) * k, -p.y_offset * k))); x += p.x_advance
    return [round(x * k), pen.getCommands()]


latin, kufi = open_font(sys.argv[1]), open_font(sys.argv[2])
G = {c: outline(*latin, c) for c in '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.'}
A = {k: outline(*kufi, t, True) for k, t in {'dubai': 'دبي', 'abudhabi': 'أبوظبي', 'emirates': 'الإمارات'}.items()}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'render', 'plateGlyphs.js')
with open(out, 'w') as o:
    o.write("// Made by tools/plateglyphs.py: the number plates' letters as outlines, [advance, path], 1000 to the em, the baseline at 0.\n"
            "// Digits and capitals: Barlow Condensed Bold; the Arabic names: Noto Kufi Arabic Bold (both SIL Open Font License 1.1).\n")
    o.write('export const GLYPHS = ' + json.dumps(G, separators=(',', ':')) + ';\n'); o.write('export const NAMES = ' + json.dumps(A, separators=(',', ':')) + ';\n')
print(os.path.getsize(out), 'bytes', {k: v[0] for k, v in A.items()}, {c: G[c][0] for c in '018AW.'})
