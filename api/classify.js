// POST /api/classify — beoordeelt één zet met Stockfish 19 + de regels van schaakroute.
// Body: { fen, uci, rating?, oppLoss?, prevUci?, book?, gameId?, ply?, by? }
const { Chess } = require('chess.js')
const { evalPosition, DEPTH } = require('../lib/evalpos')
const { classifyMove } = require('../lib/classify')
const db = require('../lib/db')
const { cors, send, body } = require('../lib/http')

const epdOf = fen => fen.split(' ').slice(0, 4).join(' ')
async function cachedEval(fen) {
  const epd = epdOf(fen)
  const hit = await db.getEval(epd, DEPTH)
  if (hit && typeof hit === 'object' && (hit.cp !== undefined || hit.mate !== undefined)) return { ...hit, cached: true }
  const e = await evalPosition(fen)
  await db.putEval(epd, DEPTH, e) // wachten: na het antwoord bevriest Vercel de functie
  return e
}

module.exports = async (req, res) => {
  if (cors(req, res)) return
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  const { fen, uci } = b
  if (typeof fen !== 'string' || fen.length > 100 || typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return send(res, 400, { error: 'fen and uci required' })
  let after
  try {
    const c = new Chess(fen)
    const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (!mv) throw new Error()
    after = c.fen()
  } catch { return send(res, 400, { error: 'illegal move or fen' }) }
  try {
    const t0 = Date.now()
    const before = await cachedEval(fen)
    const afterEval = await cachedEval(after)
    const r = classifyMove(fen, uci, before, afterEval, {
      rating: Number.isFinite(b.rating) ? b.rating : undefined,
      oppLoss: Number.isFinite(b.oppLoss) ? b.oppLoss : 0,
      prevUci: typeof b.prevUci === 'string' ? b.prevUci : undefined,
      book: !!b.book,
    })
    const out = { ...r, evalAfter: { cp: afterEval.cp, mate: afterEval.mate }, depth: DEPTH, ms: Date.now() - t0, engine: 'Stockfish 19 lite' }
    if (b.gameId && Number.isInteger(b.ply)) await db.logMove(b.gameId, b.ply, { san: r.san, uci, side: r.side, cls: r.cls, loss: r.loss, accuracy: r.accuracy, best_san: r.bestSan || null, missed_brilliant: r.missedBrilliant, by: b.by === 'bot' ? 'bot' : 'me' })
    return send(res, 200, out)
  } catch (e) {
    console.error(e)
    return send(res, 500, { error: 'engine error' })
  }
}
