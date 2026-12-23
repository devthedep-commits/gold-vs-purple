// POST /api/feedback — { kind:'bug'|'idea'|'love', text, email? } → { ok:true }; 429 = te veel berichten vandaag, 503 = niet opgeslagen
const db = require('../lib/db')
const { visit, isBot } = require('../lib/visit')
const { cors, send, body } = require('../lib/http')
module.exports = async (req, res) => {
  if (cors(req, res)) return
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  if (!b || isBot(String(req.headers['user-agent'] || ''))) return send(res, 400, { error: 'bad input' })
  const text = String(b.text || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim(), email = String(b.email || '').trim()
  if (!['bug', 'idea', 'love'].includes(b.kind) || !text || [...text].length > 500 || (email && (email.length > 120 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)))) return send(res, 400, { error: 'bad input' })
  const v = visit(req, {}), { country, device, os, browser } = v.info
  const r = await db.feedbackAdd({ kind: b.kind, body: text, email, country, device, os, browser }, v.fp)
  return r === 'ok' ? send(res, 200, { ok: true }) : r === 'limit' ? send(res, 429, { error: 'limit' }) : send(res, r === 'bad' ? 400 : 503, { error: 'not stored' })
}
