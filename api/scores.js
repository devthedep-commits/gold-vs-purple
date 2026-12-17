// GET /api/scores → { online, all, today, clock }   |   POST { gameId, name, events, timeFrac, clock, bonus } → { stored, id, score, rank }
// Zonder de tabel uit db/scores.sql geeft GET online:false; de game valt dan terug op een lijst op het apparaat.
const db = require('../lib/db')
const { cors, send, body } = require('../lib/http')
module.exports = async (req, res) => {
  if (cors(req, res)) return
  if (req.method === 'GET') {
    const t = await db.topScores()
    res.setHeader('Cache-Control', 'no-store')
    return send(res, 200, t && t.all ? { online: true, ...t } : { online: false })
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  const name = String(b.name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)
  if (!name || typeof b.gameId !== 'string' || !/^[0-9a-f-]{36}$/i.test(b.gameId)) return send(res, 400, { error: 'bad input' })
  const events = Math.max(0, Math.min(30, Math.round(Number(b.events) || 0)))
  const timeFrac = Math.max(0, Math.min(1, Number(b.timeFrac) || 0))
  const clock = [1, 3, 5, 10].includes(Number(b.clock)) ? Number(b.clock) : 0
  const bonus = Math.max(0, Math.min(30000, Math.round(Number(b.bonus) || 0)))
  const r = await db.addScore(b.gameId, name, events, timeFrac, clock, bonus)
  return send(res, 200, r || { stored: false })
}
