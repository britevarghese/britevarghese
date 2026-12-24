"""The picture sheet of the yards' things (public/assets/yard): each surface's colour in its tile, and in a second sheet which way
it faces (red, green), how rough it is (blue). python3 atlas.py <folder with each model's glTF> (after make.mjs)"""
import json, os, sys
import numpy as np
from PIL import Image
src = sys.argv[1]; tiles = json.load(open(f'{src}/tiles.json')); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/yard')
T, P = 512, 8; N = T - 2 * P; col = Image.new('RGB', (T * 8, T * 4)); nor = Image.new('RGB', (T * 8, T * 4), (128, 128, 200))


def edged(im):
    """The tile with its edge pixels carried out over its margin."""
    return Image.fromarray(np.pad(np.asarray(im), ((P, P), (P, P), (0, 0)), mode='edge'))


for i, t in enumerate(tiles):
    scan, f = t.split('/'); base = f'{src}/{scan}/textures/{f}'; at = (i % 8 * T, i // 8 * T)
    c = Image.open(base).convert('RGB').resize((N, N), Image.LANCZOS); col.paste(edged(c), at)
    n = np.asarray(Image.open(base.replace('_diff_', '_nor_gl_')).convert('RGB').resize((N, N), Image.LANCZOS)).copy(); arm = np.asarray(Image.open(base.replace('_diff_', '_arm_')).convert('RGB').resize((N, N), Image.LANCZOS))
    # (the bits of metal: shown by their shine alone; how shaded a corner is goes into the colour)
    n[..., 2] = arm[..., 1]; nor.paste(edged(Image.fromarray(n)), at)
    ao = 0.45 + 0.55 * (arm[..., :1] / 255.0); col.paste(edged(Image.fromarray((np.asarray(c) * ao).astype('uint8'))), at)
col.save(f'{OUT}/yard_c.webp', quality=80, method=6); nor.save(f'{OUT}/yard_n.webp', quality=84, method=6)
print([os.path.getsize(f'{OUT}/{f}') // 1024 for f in ('yard_c.webp', 'yard_n.webp')], 'KB')
