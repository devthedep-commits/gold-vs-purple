// POST /api/game — { action: 'start', color, level } → { id }   |   { action: 'finish', id, result, pgn } → samenvatting
const db = require('../lib/db')
const { cors, send, body } = require('../lib/http')
module.exports = async (req, res) => {
  if (cors(req, res)) return
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  if (b.action === 'start') {
    const color = b.color === 'b' ? 'b' : 'w', level = Math.max(1, Math.min(4, Number(b.level) || 2))
    const id = await db.startGame(color, level)
    return send(res, 200, { id: id || null, stored: !!id })
  }
  if (b.action === 'finish' && typeof b.id === 'string') {
    const result = ['win', 'lose', 'draw'].includes(b.result) ? b.result : 'unknown'
    const sum = await db.finishGame(b.id, result, typeof b.pgn === 'string' ? b.pgn.slice(0, 20000) : null)
    return send(res, 200, sum || { stored: false })
  }
  return send(res, 400, { error: 'unknown action' })
}
