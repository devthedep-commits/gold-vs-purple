// POST /api/inbox — { key, del? } → { n, list } berichten van spelers voor /stats; del wist eerst dat bericht
const db = require('../lib/db')
const { send, body } = require('../lib/http')
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  if (typeof b.key !== 'string' || b.key.length < 16 || b.key.length > 100) return send(res, 401, { error: 'key' })
  const r = await db.feedbackList(b.key, /^[0-9a-f-]{36}$/i.test(b.del) ? b.del : null)
  return r ? send(res, 200, r) : send(res, db.failed() ? 503 : 401, { error: 'key' })
}
