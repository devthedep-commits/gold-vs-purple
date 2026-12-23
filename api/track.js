// POST /api/track — { t:'v', s, fresh, ref, utm } bezoek | { t:'t', s, sec } tijd | { t:'p', s, n, kind, lv, clock } spel begint | { t:'e', s, n, r } spel klaar
// Zonder de tabellen uit db/stats.sql gebeurt er niets; het spel merkt er niets van.
const db = require('../lib/db')
const { visit, isBot } = require('../lib/visit')
const { cors, body } = require('../lib/http')
module.exports = async (req, res) => {
  if (cors(req, res)) return
  const done = c => { res.statusCode = c; res.end() }
  if (req.method !== 'POST') return done(405)
  let b
  try { b = await body(req) } catch { return done(400) }
  if (!b || !/^[0-9a-f]{32}$/.test(b.s) || !['v', 't', 'p', 'e'].includes(b.t)) return done(400)
  if (isBot(String(req.headers['user-agent'] || ''))) return done(204)
  const int = x => Math.max(0, Math.min(86400, Math.round(Number(x) || 0)))
  const p = { t: b.t, s: b.s, sec: int(b.sec) }
  if (b.t === 'v') { const v = visit(req, b); await db.track({ ...p, fresh: b.fresh === true, ...v.info }, v.fp) }
  else await db.track({ ...p, n: int(b.n), kind: String(b.kind || ''), lv: int(b.lv), clock: int(b.clock), r: String(b.r || '') }, '')
  return done(204)
}
