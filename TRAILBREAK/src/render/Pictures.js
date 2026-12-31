// The pictures things are painted with, at the size the graphics level has use for. On 'low' none of a tree or a person is over 512 a side: at six metres and more a thousand points across a face or a
// spray of leaves are never seen, and the driver's alone took 80 MB of a laptop's memory, a wood's leaves 34. And each file held once, however many things are painted with it.
// Once a higher level is chosen they are all had again whole. (Since 0.1.68: 218 MB of pictures on the card in the Wilds on 'low', 301 before.)
import * as THREE from 'three';

const MOST = 512, PLAIN = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
const small = new Map(), files = new Map(); let low = false;

/** 'low' graphics or not, as the game starts and as it is changed. */
export function pictureLevel(q) { const was = low; low = q === 'low'; if (was && !low) wholeAgain(); }

const fit = async (im) => { const k = MOST / Math.max(im.width, im.height); if (k >= 1) return im; const b = await createImageBitmap(im, { ...PLAIN, resizeWidth: Math.max(1, Math.round(im.width * k)), resizeHeight: Math.max(1, Math.round(im.height * k)), resizeQuality: 'high' }); im.close?.(); return b; };

/** A picture in a file, as a texture (one for each file). url; srgb: colours, not numbers; set(t): what else it is to be. */
export function pictureOf(url, srgb, set = () => {}) {
  const key = `${url} ${srgb}`; if (files.has(key)) return files.get(key);
  const read = () => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b, PLAIN));
  const p = read().then(async (im) => { const t = new THREE.Texture(); t.name = url.split('/').slice(-2).join('/'); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; const over = low && Math.max(im.width, im.height) > MOST; t.image = over ? await fit(im) : im; if (over) small.set(t, read); set(t); t.needsUpdate = true; return t; });
  files.set(key, p); p.catch(() => files.delete(key)); return p;
}

const slots = (o, f) => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) f(m[k], `${m.name}|${k}`); };
/** A loaded model's pictures, made small on 'low' (before they are first drawn). again(): the model loaded anew, for when they are wanted whole. */
export async function fitModel(root, again) {
  if (!low || typeof createImageBitmap === 'undefined') return; const T = new Map(); root.traverse((o) => slots(o, (t, k) => { if (!T.has(t) && t.image?.width && Math.max(t.image.width, t.image.height) > MOST && !(t.image instanceof HTMLCanvasElement)) T.set(t, k); })); if (!T.size) return;
  let fresh = null; const whole = () => (fresh ||= again().then((r) => { const by = new Map(); r.traverse((o) => slots(o, (t, k) => by.set(k, t.image))); return by; }));
  await Promise.all([...T].map(async ([t, k]) => { try { t.image = await fit(t.image); t.needsUpdate = true; small.set(t, async () => (await whole()).get(k)); } catch (e) { console.warn('picture', e.message); } }));
}

/** All that were made small, whole again. */
export async function wholeAgain() { const L = [...small]; small.clear(); for (const [t, read] of L) try { const im = await read(); if (!im) continue; t.dispose(); t.image = im; t.needsUpdate = true; } catch (e) { console.warn('picture', e.message); } }
/** (how many are small just now) */
export const smallOnes = () => small.size;
