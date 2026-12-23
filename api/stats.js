// POST /api/stats — { key, days } → cijfers voor /stats. De code staat in de body, zodat hij niet in logboeken komt.
const db = require('../lib/db')
const { send, body } = require('../lib/http')
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  if (typeof b.key !== 'string' || b.key.length < 16 || b.key.length > 100) return send(res, 401, { error: 'key' })
  const r = await db.stats(b.key, [0, 1, 7, 30, 90].includes(b.days) ? b.days : 7)
  return r ? send(res, 200, r) : send(res, r === null && db.failed() ? 503 : 401, { error: 'key' })
}
