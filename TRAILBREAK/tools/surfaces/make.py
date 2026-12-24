"""The photographed surfaces the buildings are made of (public/assets/build): scans from Poly Haven (CC0), each its colour and,
in one picture beside it, which way it faces (red, green) and how rough it is (blue).

  python3 make.py <folder to keep the downloads in>

Some are painted in the game (plaster, sheet, concrete: src/render/Weathering.js): those are made even, about one grey, so
that the paint is the game's and the wear the photograph's. The size of each on a wall is in src/render/Photos.js.
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/build')
# name -> (scan, how: 'as it is' (times), or 'even': how much of its own colour is kept)
WHAT = {
    'log': ('wood_trunk_wall', 1.75), 'planks': ('weathered_planks', 1.7), 'boards': ('weathered_brown_planks', 1.25), 'lumber': ('raw_plank_wall', 0.95),
    'shingle': ('roof_slates_02', 0.8), 'tiles': ('clay_roof_tiles_03', 0.9), 'stone': ('castle_wall_slates', 0.85), 'laterite': ('rustic_stone_wall', 'even', 0.5),
    'brick': ('red_brick_03', 1.0), 'fort': ('coral_fort_wall_01', 'even', 0.6), 'bark': ('bark_brown_02', 0.9),
    'sheet': ('corrugated_iron_03', 'even', 0.25), 'rust': ('worn_corrugated_iron', 0.95), 'plaster': ('painted_plaster_wall', 'even', 0.2), 'concrete': ('concrete_wall_006', 'even', 0.35),
}


def get(folder, scan, kind):
    f = os.path.join(folder, f'{scan}_{kind}_1k.jpg')
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{scan}/{scan}_{kind}_1k.jpg', f)
    return Image.open(f)


def linear(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


if __name__ == '__main__':
    keep = sys.argv[1]; os.makedirs(keep, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    for name, (scan, how, *own) in WHAT.items():
        c = linear(np.asarray(get(keep, scan, 'diff').convert('RGB'), dtype=np.float64) / 255)
        if how == 'even':
            # (each point's light and dark about a middle grey of 0.36; of its hue, `own`; no broad patches lighter than others)
            L = c @ [0.2126, 0.7152, 0.0722]; small = Image.fromarray((L * 255).astype('uint8')).resize((8, 8), Image.BOX).resize(L.shape[::-1], Image.BICUBIC); broad = np.asarray(small, dtype=np.float64) / 255
            hue = c / np.maximum(L, 1e-4)[..., None]; hue /= hue.mean((0, 1)); c = (0.36 * L / np.maximum(broad * 0.5 + L.mean() * 0.5, 0.02))[..., None] * (1 + (hue - 1) * own[0])
        else: c = c * how
        Image.fromarray((srgb(c) * 255).round().astype('uint8')).save(f'{OUT}/{name}_c.webp', quality=82, method=6)
        n = get(keep, scan, 'nor_gl').convert('RGB').resize((512, 512), Image.LANCZOS); r = get(keep, scan, 'rough').convert('L').resize((512, 512), Image.LANCZOS)
        n = np.asarray(n).copy(); n[..., 2] = np.asarray(r); Image.fromarray(n).save(f'{OUT}/{name}_n.webp', quality=88, method=6)
        m = (c @ [0.2126, 0.7152, 0.0722]).mean(); print(f'{name:9} {scan:26} light {m:.3f}  rough {np.asarray(r).mean() / 255:.2f}  {os.path.getsize(f"{OUT}/{name}_c.webp") // 1024} + {os.path.getsize(f"{OUT}/{name}_n.webp") // 1024} KB')
