// VETTA's icons from the drawings logo.py makes (public/icons/*.svg): the .png for browsers and phones, the .ico and .png for
// the Windows app (desktop/build).   node tools/brand/icons.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), I = path.join(R, 'public/icons'), at = (svg, n) => sharp(path.join(I, `${svg}.svg`), { density: Math.max(72, (72 * n) / 128) }).resize(n, n).png({ compressionLevel: 9 }).toBuffer();
for (const [svg, n, to] of [['icon', 192, 'icon-192'], ['icon', 512, 'icon-512'], ['icon-maskable', 512, 'maskable-512']]) fs.writeFileSync(path.join(I, `${to}.png`), await at(svg, n));
const sizes = [16, 24, 32, 48, 64, 128, 256], P = await Promise.all(sizes.map((n) => at(n <= 48 ? 'icon-small' : 'icon', n))), head = Buffer.alloc(6 + 16 * P.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(P.length, 4); let off = head.length;
P.forEach((b, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = sizes[i] % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length; });
const D = path.join(R, 'desktop/build'); fs.writeFileSync(path.join(D, 'icon.ico'), Buffer.concat([head, ...P])); fs.writeFileSync(path.join(D, 'icon.png'), await at('icon', 512));
