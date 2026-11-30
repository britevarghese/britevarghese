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
export function launch({ webgpu = false } = {}) {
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
