// The photographs on the pages (src/ui/Regions.js): each world, wide and with no truck in it (the player's own stands in
// front of it on the home page), each of its maps with a truck on one of the tracks, and the animals of the rainforest;
// taken on the track page (trail.html) from the built maps. Needs playwright (or playwright-core and a Chromium), Pillow
// for the .webp, the maps (node tools/maps.mjs) and the game served (node server.js):
//   node tools/regionpics.cjs <baseUrl> [name...]                 -> public/assets/ui/regions/<name>.webp
//   node tools/regionpics.cjs <baseUrl> --out=<folder> name...    somewhere else, to look at first
//   node tools/regionpics.cjs <baseUrl> --out=<folder> --try='{"a":{"map":"maw","trail":0,"at":0.4}}'
// A picture: map; trail (by number), at (0 to 1 along it); view, back, up, turn, fov (src/dev/trail.js stand); hour; truck,
// or none for an empty view, wide; or wild, the animals' (wildShot), wide if it says so; crop [left, top,
// right, bottom] keeps that part of it; cam, a camera of its own; tide, flood, clock: how those stand. (The animals go where they like: look at theirs, with --out, and take them again
// until one stands well.)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { ({ chromium } = require('playwright')); }
const WIDE = [1920, 1080], SMALL = [640, 400], PICTURES = require('./regionpics.json');
const wide = (p) => !!p.wide || !(p.truck || p.wild);

(async () => {
  const argv = process.argv.slice(2), opt = (k) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), [base = 'http://127.0.0.1:3000/', ...names] = argv.filter((a) => !a.startsWith('--'));
  const all = opt('try') ? JSON.parse(opt('try')) : PICTURES, out = path.resolve(opt('out') || path.join(__dirname, '..', 'public', 'assets', 'ui', 'regions')); fs.mkdirSync(out, { recursive: true });
  const todo = Object.entries(all).filter(([n]) => !names.length || names.includes(n)), pages = new Map();
  // (a page for each map and truck: its pictures one after another)
  for (const [n, p] of todo) { const k = `${p.map} ${p.truck || 'thar'} ${wide(p) ? 'wide' : 'small'} ${p.quality || 'high'}`; if (!pages.has(k)) pages.set(k, []); pages.get(k).push([n, p]); }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
  for (const [k, L] of pages) {
    const [map, truck, size, quality] = k.split(' '), scale = +(opt('scale') || 1), [w, h] = size === 'wide' ? WIDE : SMALL.map((v) => v * 1.5);
    const page = await browser.newPage({ viewport: { width: Math.round(w * scale), height: Math.round(h * scale) }, deviceScaleFactor: 1 }); page.setDefaultTimeout(20 * 60000);
    page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
    await page.goto(new URL(`trail.html?map=${map}&truck=${truck}&quality=${opt('quality') || quality}&ready=1`, base).href);
    await page.waitForFunction(() => window.__ready === true, null, { polling: 500 });
    for (const [n, p] of L) {
      const t = Date.now(), png = await page.evaluate(async (p) => {
        const W = window.world; if (p.clock) W.setClock(p.clock); if (p.tide !== undefined) W.setTide(p.tide, 0); if (p.flood !== undefined) W.setFlood(p.flood);
        if (p.wild) await window.wildShot({ hour: p.hour, ...p.wild });
        else if (p.cam) {
          // (a camera set down: x, z, the way it looks (degrees), how far over the ground, how far up it looks, how wide)
          const [x, z, yaw, up, pitch = 0, fov = 55] = p.cam, a = yaw * Math.PI / 180, q = pitch * Math.PI / 180, y = Math.max(W.terrain(x, z), W.water(x, z)) + up, c = window.view.camera; await window.stand({ x: x - Math.sin(a) * 40, z: z - Math.cos(a) * 40, yaw: a, hour: p.hour, bare: true, frames: 0 });
          c.fov = fov; c.updateProjectionMatrix(); c.position.set(x, y, z); c.lookAt(x + Math.sin(a) * Math.cos(q) * 50, y + Math.sin(q) * 50, z + Math.cos(a) * Math.cos(q) * 50); window.seen({ focus: c.position, frames: 2 }); window.views.water.update(c, 0.016); for (let i = 0; i < 90; i++) window.views.landmarks.update(c, 0.1); window.view.render(); window.view.render();
        }
        else { window.stand({ ...p, trail: window.tracks()[p.trail], bare: !p.truck, frames: 2 }); window.views.landmarks.update(window.view.camera, 0.016); window.view.render(); }
        return document.querySelector('#app canvas').toDataURL('image/png');
      }, p), file = path.join(out, `${n}.png`);
      fs.writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
      if (!opt('out')) { const [W, H] = size === 'wide' ? WIDE : SMALL; execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\na=sys.argv; i=Image.open(a[1]).convert("RGB"); c=[float(v)*i.size[k%2] for k,v in enumerate(a[6].split(","))]; i.crop([round(v) for v in c]).resize((int(a[3]), int(a[4])), Image.LANCZOS).save(a[2], quality=int(a[5]), method=6)', file, file.replace(/png$/, 'webp'), W, H, size === 'wide' ? 82 : 80, (p.crop || [0, 0, 1, 1]).join()]); fs.unlinkSync(file); }
      console.log(n, `${((Date.now() - t) / 1000).toFixed(0)} s`);
    }
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
