// Zoals schaakroute GameReview evalPosition: PosEval vanuit wit, met de op één na beste zet (multipv 2)
const { Chess } = require('chess.js')
const { analyse } = require('./engine')
const DEPTH = 14
async function evalPosition(fen, depth = DEPTH) {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -10000 : 10000 }
  if (c.isStalemate() || c.isInsufficientMaterial()) return { cp: 0 }
  // Stelling waarin de kant die níet aan zet is schaak staat, is illegaal en laat Stockfish crashen
  const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'
  try { if (new Chess(p.join(' ')).inCheck()) throw new Error('illegal position') } catch (e) { if (e.message === 'illegal position') throw e }
  const a = await analyse(fen, { depth, multipv: 2 })
  if (!a || !a.lines[0]) throw new Error('engine failed')
  const stm = c.turn() === 'w' ? 1 : -1
  const conv = l => (l.mate !== undefined ? { mate: stm * l.mate } : { cp: stm * (l.cp ?? 0) })
  const first = conv(a.lines[0]), second = a.lines[1] ? conv(a.lines[1]) : undefined
  return { ...first, best: a.bestmove ?? undefined, pv: a.lines[0].pv.slice(0, 8), cp2: second?.cp, mate2: second?.mate, depth: a.lines[0].depth }
}
module.exports = { evalPosition, DEPTH }
