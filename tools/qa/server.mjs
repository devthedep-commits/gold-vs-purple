// Test server for the game. Serves public/ and answers /api/* with made-up data; nothing reaches the live game.
// node server.mjs PORT [PUBLIC_DIR]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const PORT = +process.argv[2] || 4311, ROOT = path.resolve(process.argv[3] || new URL('../../public', import.meta.url).pathname);
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.css': 'text/css' };
const N = 'ZAP MIA LEO KAT REX IVY SAM NOA TIM EVA'.split(' '), row = (n, i) => ({ id: 'q' + i, name: n, score: 34116 - i * 2873, level: 4 - (i % 4), result: 'win', color: i % 2 ? 'b' : 'w', clock: i % 3 ? 0 : 5, created_at: new Date().toISOString() });
const L = N.map(row);
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const k = u.pathname.slice(5), j = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)) };
    if (process.env.OFFLINE) return j(503, {});
    q.resume();
    /* SRV=traag: de beoordeling hapert zoals het live ook kan: soms vlot, soms negen tellen niets en dan een fout */
    if (k === 'classify' && process.env.SRV) { const r = Math.random(), C = ['best', 'good', 'great', 'brilliant', 'blunder', 'miss', 'mistake', 'inaccuracy'];
      return r < .2 ? setTimeout(() => j(500, {}), r < .12 ? 9500 : 50) : setTimeout(() => j(200, { cls: C[Math.random() * C.length | 0], epLoss: Math.random() * 30, loss: 5, accuracy: 80, bestSan: 'Nf3', bestUci: 'g1f3', mateIn: 0 }), 80 + Math.random() * (r > .85 ? 4500 : 900)) }
    if (k === 'scores') return j(200, q.method === 'GET' ? { online: true, all: L, today: L.slice(0, 4), clock: L.slice(2, 7) } : { stored: true, id: 'me', score: 12345, rank: 7 });
    if (k === 'daily') return j(200, { online: true, top: N.slice(0, 5).map((name, i) => ({ name, rank: i + 1, ms: 21000 + i * 3400 })), me: null, n: 23 });
    if (k === 'feedback') return j(200, { ok: true });
    if (k === 'game') return j(200, { id: '00000000-0000-4000-8000-000000000000' });
    if (k === 'track') return j(200, {});
    return j(404, {});
  }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) return s.writeHead(403).end();
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => {
    if (e) return s.writeHead(404).end();
    if (f === path.join(ROOT, 'index.html')) { const t = b.toString(), i = t.lastIndexOf('}', t.lastIndexOf('</script>')); b = Buffer.from(t.slice(0, i) + ';window.__x={x:s=>eval(s)};' + t.slice(i)) }
    s.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b);
  });
}).listen(PORT, '127.0.0.1', () => console.log('qa server', PORT, ROOT));
