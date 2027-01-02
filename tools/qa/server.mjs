// Test server for the game. Serves public/ and answers /api/* with made-up data; nothing reaches the live game.
// node server.mjs PORT [PUBLIC_DIR]      ONLINE=1: /api/online echt, met een Postgres op deze laptop (zie pg/). HOST=0.0.0.0: ook voor een telefoon op dezelfde wifi
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const PORT = +process.argv[2] || 4311, ROOT = path.resolve(process.argv[3] || new URL('../../public', import.meta.url).pathname);
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.css': 'text/css' };
const N = 'ZAP MIA LEO KAT REX IVY SAM NOA TIM EVA'.split(' '), row = (n, i) => ({ id: 'q' + i, name: n, score: 34116 - i * 2873, level: 4 - (i % 4), result: 'win', color: i % 2 ? 'b' : 'w', clock: i % 3 ? 0 : 5, created_at: new Date().toISOString() });
const L = N.map(row);
let PG = null, OAPI = null, CH = null; if (process.env.ONLINE) { PG = await (await import('./pg/db.mjs')).pg(); OAPI = (await import('node:module')).createRequire(import.meta.url)('../../api/online.js'); CH = (await import('node:module')).createRequire(import.meta.url)('../../lib/chaos.js') }
let drop = 0; /* /api/_test?drop=1: de lijn is weg; ?down=1: de database is weg; ?slow=800: trage lijn; ?ev=train: dit event komt na de volgende zet */
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const k = u.pathname.slice(5), j = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)) };
    if (process.env.OFFLINE) return j(503, {});
    if (k === '_test' && PG) { const q2 = u.searchParams; if (q2.has('drop')) drop = +q2.get('drop'); if (q2.has('down')) PG.down = +q2.get('down'); if (q2.has('slow')) PG.slow = +q2.get('slow'); if (q2.has('ev')) CH.T.next = q2.get('ev') || null; return j(200, q2.has('sql') ? (await PG.db.query(q2.get('sql'))).rows : { drop, down: PG.down, slow: PG.slow, n: PG.n }) }
    if (k === 'online' && OAPI) { if (drop === 1 || drop > 1 && Math.random() * 100 < drop) return q.destroy(); return OAPI(q, s) }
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
  // /klaar?NAAM: een bekende speler met ONLINE al gekozen in het menu, dan door naar het spel
  if (u.pathname === '/klaar') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(`<script>const k='goud-vs-paars-v1',o=JSON.parse(localStorage.getItem(k)||'{}');if(!o.onl)localStorage.setItem(k,JSON.stringify({...o,rush1:1,games:Math.max(9,o.games||0),named:true,ini:location.search.slice(1,4),mnl:'online'}));location.replace('/')</script>`) }
  // /twee: twee telefoons naast elkaar om zelf beide kanten te spelen. Twee adressen, zodat ze elk hun eigen opslag hebben
  if (u.pathname === '/twee') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(`<!doctype html><title>CHECK ATTACK ONLINE</title><style>body{margin:0;height:100vh;display:flex;justify-content:center;align-items:center;gap:2vw;background:#0b0216}iframe{box-sizing:border-box;border:4px solid #4a2492;width:min(390px,48vw,46vh);aspect-ratio:390/844;background:#000}</style><iframe src="http://127.0.0.1:${PORT}/klaar?ONE" allow="autoplay;clipboard-write"></iframe><iframe src="http://localhost:${PORT}/klaar?TWO" allow="autoplay;clipboard-write"></iframe>`) }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) return s.writeHead(403).end();
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => {
    if (e) return s.writeHead(404).end();
    if (f === path.join(ROOT, 'index.html')) { const t = b.toString(), i = t.lastIndexOf('}', t.lastIndexOf('</script>')); b = Buffer.from(t.slice(0, i) + ';window.__x={x:s=>eval(s)};' + t.slice(i)) }
    s.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b);
  });
}).listen(PORT, process.env.HOST || '127.0.0.1', () => console.log('qa server', PORT, ROOT));
