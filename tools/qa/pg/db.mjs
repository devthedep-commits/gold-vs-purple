// Een echte Postgres op deze laptop, met de tabellen uit db/*.sql, en ervoor een namaak-Supabase (alleen /rest/v1/rpc/…).
// Zo draait api/online.js in de tests precies zoals live. Er gaat niets naar de echte database.
import http from 'node:http'; import fs from 'node:fs'; import { PGlite } from '@electric-sql/pglite';
export async function pg(files = ['schema', 'stats', 'rush', 'online']) {
  const db = new PGlite(); await db.exec('create role anon; create role authenticated;');
  for (const f of files) await db.exec(fs.readFileSync(new URL(`../../../db/${f}.sql`, import.meta.url), 'utf8'));
  const api = { db, down: 0, slow: 0, n: 0 };
  api.rpc = async (fn, a) => { const k = Object.keys(a), v = k.map(x => a[x] !== null && typeof a[x] === 'object' ? JSON.stringify(a[x]) : a[x]);
    return db.transaction(async t => { await t.exec('set local role anon'); return (await t.query(`select public.${fn.replace(/\W/g, '')}(${k.map((x, i) => `${x.replace(/\W/g, '')} => $${i + 1}`)}) as r`, v)).rows[0].r }) };
  const srv = http.createServer(async (q, s) => { let b = ''; for await (const c of q) b += c; api.n++; if (api.slow) await new Promise(r => setTimeout(r, api.slow));
    if (api.down) { s.writeHead(503); return s.end('down') }
    try { const r = await api.rpc(q.url.split('/').pop(), JSON.parse(b || '{}')); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(r)) } catch (e) { s.writeHead(400); s.end(e.message) } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); api.url = `http://127.0.0.1:${srv.address().port}`; api.stop = () => { srv.close(); return db.close() };
  process.env.SUPABASE_URL = api.url; process.env.SUPABASE_KEY = 'test'; return api;
}
