// The game's own files, handed to its page from the folder it's installed in: public/ at "/", src/ at "/src/", as the
// server (../server.js) lays them out, whole or in part (Range: the voices), and nothing outside those two.
'use strict';
const fs = require('fs');
const path = require('path');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.woff2': 'font/woff2',
};
const plain = (status, text) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

/** root: the folder with public/ and src/ in it; config: what /api/config says. -> (Request) => Promise<Response> */
module.exports = function files(root, config) {
  const PUBLIC = path.join(root, 'public'), SRC = path.join(root, 'src');
  return async (req) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, 'Method not allowed');
    let name; try { name = decodeURIComponent(new URL(req.url).pathname); } catch { return plain(400, 'Bad request'); }
    if (name === '/api/config') return Response.json(config);
    if (name.startsWith('/api/')) return plain(404, 'Not found');
    if (name.endsWith('/')) name += 'index.html';
    const src = name.startsWith('/src/'), base = src ? SRC : PUBLIC, file = path.normalize(path.join(base, src ? name.slice(5) : name));
    if (name.includes('\0') || !file.startsWith(base + path.sep)) return plain(403, 'Forbidden');
    let f; try {
      f = await fs.promises.open(file, 'r'); const st = await f.stat(); if (!st.isFile()) return plain(404, 'Not found');
      const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' }; let from = 0, to = st.size - 1, status = 200;
      const m = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim());
      if (m && (m[1] || m[2]) && st.size) { if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(+m[2], to); } else from = Math.max(0, st.size - +m[2]); if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } }); status = 206; headers['Content-Range'] = `bytes ${from}-${to}/${st.size}`; }
      const n = Math.max(0, to - from + 1); headers['Content-Length'] = String(n); if (req.method === 'HEAD') return new Response(null, { status, headers });
      const buf = Buffer.allocUnsafe(n); let got = 0; while (got < n) { const { bytesRead } = await f.read(buf, got, n - got, from + got); if (!bytesRead) break; got += bytesRead; }
      return new Response(got === n ? buf : buf.subarray(0, got), { status, headers });
    } catch (e) { return e.code === 'ENOENT' || e.code === 'ENOTDIR' ? plain(404, 'Not found') : plain(500, 'Could not be read'); } finally { await f?.close().catch(() => {}); }
  };
};
