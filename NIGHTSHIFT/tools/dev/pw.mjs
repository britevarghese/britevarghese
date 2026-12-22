// Locates playwright-core + the preinstalled Chromium and launches it with software GL.
import fs from 'node:fs';
const CANDIDATES = [
  process.env.PLAYWRIGHT_CORE,
  new URL('../../node_modules/playwright-core/index.mjs', import.meta.url).pathname,
  '/tmp/claude-0/-home-user-britevarghese/ea210266-c2f2-5d4e-bb96-a00562a842af/scratchpad/t/node_modules/playwright-core/index.mjs',
].filter(Boolean);
const found = CANDIDATES.find((p) => fs.existsSync(p));
if (!found) throw new Error('playwright-core not found: run `npm install` in NIGHTSHIFT or set PLAYWRIGHT_CORE');
export const PW = await import(found);
// webgpu: with a software WebGPU adapter too (SwiftShader's Vulkan), for the game's WebGPU renderer (settings:
// graphics.backend 'webgpu'). Slow, but it runs the real WebGPU path.
// (an option the tool that's running doesn't know: stop, don't run without it. shot.mjs once took --backend webgpu, drew
// everything on WebGL and said nothing. Known: written in the tool's own source, as --name or args.name)
function knownOptions() {
  const file = process.argv[1] || ''; if (!/[\\/]tools[\\/]dev[\\/]/.test(file)) return;
  const src = fs.readFileSync(file, 'utf8');
  const bad = process.argv.slice(2).filter((a) => /^--[a-z]/i.test(a)).map((a) => a.slice(2).split('=')[0]).filter((n) => !new RegExp(`(--|args\\.|args\\[['"])${n}(?![\\w-])`).test(src));
  if (bad.length) { console.error(`${file.split(/[\\/]/).pop()}: no such option: ${bad.map((n) => '--' + n).join(', ')}`); process.exit(2); }
}

export function launch({ webgpu = false } = {}) {
  knownOptions();
  return PW.chromium.launch({
    executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
      ...(webgpu ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--disable-gpu-watchdog'] : [])],
  });
}

// A headless browser's software WebGPU adapter draws, but loses its device the moment a frame is presented to a canvas
// (a bare triangle does it). OFFSCREEN_GPU, added to a page before its scripts (page.addInitScript), hands every
// canvas's WebGPU context an ordinary texture in place of its swap chain: the page renders as it always does - tone
// mapping, colour space and all - and nothing is ever presented. gpuShot(page) then reads that texture back and lays
// the picture over the page (for page.screenshot), returning its size and mean brightness (0..1).
export const OFFSCREEN_GPU = `(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = get.call(this, type, ...rest);
    if (type !== 'webgpu' || !ctx || ctx.__offscreen) return ctx;
    ctx.__offscreen = true;
    const canvas = this; let cfg = null, tex = null;
    ctx.configure = (c) => { cfg = c; tex?.destroy(); tex = null; };
    ctx.unconfigure = () => { cfg = null; tex?.destroy(); tex = null; };
    ctx.getCurrentTexture = () => {
      if (!tex || tex.width !== canvas.width || tex.height !== canvas.height) {
        tex?.destroy();
        tex = cfg.device.createTexture({ size: [Math.max(1, canvas.width), Math.max(1, canvas.height)], format: cfg.format, usage: (cfg.usage ?? GPUTextureUsage.RENDER_ATTACHMENT) | GPUTextureUsage.COPY_SRC, viewFormats: cfg.viewFormats || [] });
      }
      return tex;
    };
    (window.__gpuSurfaces ||= []).push({ canvas, cfg: () => cfg, tex: () => tex });
    return ctx;
  };
})();`;
export async function gpuShot(page) {
  return page.evaluate(async () => {
    const s = (window.__gpuSurfaces || []).filter((q) => q.tex()).sort((a, b) => b.canvas.width * b.canvas.height - a.canvas.width * a.canvas.height)[0];
    if (!s) return null;
    const tex = s.tex(), cfg = s.cfg(), d = cfg.device, w = tex.width, h = tex.height, row = Math.ceil((w * 4) / 256) * 256;
    const buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = d.createCommandEncoder(); e.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [w, h]); d.queue.submit([e.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange()), out = new Uint8ClampedArray(w * h * 4), bgra = /^bgra/.test(cfg.format);
    let sum = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * row + x * 4, o = (y * w + x) * 4, r = src[i + (bgra ? 2 : 0)], g = src[i + 1], b = src[i + (bgra ? 0 : 2)];
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; sum += r * 0.3 + g * 0.59 + b * 0.11;
    }
    buf.unmap(); buf.destroy();
    let c = document.getElementById('__gpuShot');
    if (!c) { c = document.createElement('canvas'); c.id = '__gpuShot'; s.canvas.parentNode.insertBefore(c, s.canvas.nextSibling); }
    c.width = w; c.height = h; c.style.cssText = 'position:absolute;left:0;top:0;width:' + (s.canvas.clientWidth || w) + 'px;height:' + (s.canvas.clientHeight || h) + 'px;pointer-events:none';
    c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    return { width: w, height: h, format: cfg.format, mean: +(sum / (w * h) / 255).toFixed(4) };
  });
}

// GPU_TRACE, added to a page before its scripts (after OFFSCREEN_GPU): who frees what a frame still needs. Every
// buffer and texture remembers where it was made and where it was destroyed; every command buffer, what it uses; and
// a submit of one that uses something destroyed is written to the console with both places.
export const GPU_TRACE = `(() => {
  if (!self.GPUDevice) return;
  const at = () => new Error().stack.split('\\n').slice(3, 13).map((l) => l.trim().replace(/^at /, '').replace(/https?:\\/\\/[^/]+/, '')).join(' < ');
  const wrap = (P, n, f) => { const o = P[n]; if (o) P[n] = function (...a) { return f.call(this, o, a); }; };
  for (const [n, k] of [['createBuffer', 'buffer'], ['createTexture', 'texture']]) wrap(GPUDevice.prototype, n, function (o, a) { const r = o.apply(this, a); r.__t = { k, label: a[0].label || '', size: a[0].size, made: at() }; return r; });
  for (const P of [GPUBuffer.prototype, GPUTexture.prototype]) wrap(P, 'destroy', function (o, a) { if (this.__t && !this.__t.gone) this.__t.gone = at(); return o.apply(this, a); });
  wrap(GPUTexture.prototype, 'createView', function (o, a) { const v = o.apply(this, a); v.__r = this; return v; });
  wrap(GPUDevice.prototype, 'createBindGroup', function (o, a) { const g = o.apply(this, a); g.__r = []; for (const e of a[0].entries) { const q = e.resource; const t = q?.buffer || q?.__r || q; if (t?.__t) g.__r.push(t); } return g; });
  const uses = (enc, t) => { if (t?.__t) (enc.__use ||= new Set()).add(t); };
  wrap(GPUCommandEncoder.prototype, 'beginRenderPass', function (o, a) { const p = o.apply(this, a); p.__use = this.__use ||= new Set(); for (const c of [...(a[0].colorAttachments || []), a[0].depthStencilAttachment]) if (c) { uses(this, c.view?.__r); uses(this, c.resolveTarget?.__r); } return p; });
  for (const P of [GPURenderPassEncoder.prototype, self.GPURenderBundleEncoder?.prototype].filter(Boolean)) {
    wrap(P, 'setVertexBuffer', function (o, a) { uses(this, a[1]); return o.apply(this, a); });
    wrap(P, 'setIndexBuffer', function (o, a) { uses(this, a[0]); return o.apply(this, a); });
    wrap(P, 'setBindGroup', function (o, a) { for (const t of a[1]?.__r || []) uses(this, t); return o.apply(this, a); });
  }
  wrap(GPUCommandEncoder.prototype, 'finish', function (o, a) { const c = o.apply(this, a); c.__use = this.__use; return c; });
  const seen = new Set();
  wrap(GPUQueue.prototype, 'submit', function (o, a) { for (const c of a[0]) for (const t of c.__use || []) if (t.__t.gone) { const k = t.__t.gone; if (!seen.has(k)) { seen.add(k); console.warn('[GPU_TRACE] submitted a destroyed ' + t.__t.k + ' "' + t.__t.label + '" size ' + JSON.stringify(t.__t.size) + '\\n   destroyed: ' + k + '\\n   made: ' + t.__t.made); } } return o.apply(this, a); });
})();`;
