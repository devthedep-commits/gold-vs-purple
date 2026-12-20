// GET /api/daily?day=&who= → { online, top, me, n }   |   POST { day, who, name, ms } → zelfde antwoord
// Zonder de tabel uit db/daily.sql is het antwoord online:false; de game toont dan alleen de tijden op het apparaat.
const db = require('../lib/db')
const { cors, send, body } = require('../lib/http')
const okWho = w => typeof w === 'string' && /^[0-9a-f]{32}$/.test(w)
const okDay = d => Number.isInteger(d) && Math.abs(d - Math.floor(Date.now() / 864e5)) <= 1
module.exports = async (req, res) => {
  if (cors(req, res)) return
  res.setHeader('Cache-Control', 'no-store')
  const out = t => send(res, 200, t && t.top ? { online: true, ...t } : { online: false })
  if (req.method === 'GET') {
    const q = new URL(req.url, 'http://x').searchParams, day = Number(q.get('day')), who = q.get('who')
    if (!okDay(day)) return send(res, 400, { error: 'bad day' })
    return out(await db.dailyTop(day, okWho(who) ? who : ''))
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  const name = String(b.name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3), ms = Math.round(Number(b.ms))
  if (!name || !okDay(b.day) || !okWho(b.who) || !(ms >= 3000 && ms <= 60000)) return send(res, 400, { error: 'bad input' })
  return out(await db.dailyAdd(b.day, b.who, name, ms))
}
