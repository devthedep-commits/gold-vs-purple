// Zetbeoordeling (briljant … blunder), overgenomen uit schaakroute src/lib/review.ts (GPL-3.0-or-later).
// Zelfde REVIEW_MODEL en regels; hier voor één zet tegelijk, live tijdens een potje.
// Het lerende model (move-model.json) is in schaakroute leeg, dus alleen de vaste regels, net als daar.
const { Chess } = require('chess.js')

const REVIEW_MODEL = {
  k: 0.00368208, clamp: 1000, mateCp: 0, mateStep: 0,
  epSlopeAt500: 1, epSlopeAt2000: 2, epCap: 1000,
  bestMaxLoss: 0.05, blunderMaxWinAfter: 30,
  greatGap: 10, greatMinOpponentLoss: 0, greatInCheck: 1, greatRecapture: 0,
  losingCp: 300, losingMistakeCp: 200,
  brilliantWinCapCp: 0, brilliantMoreHanging: 0, brilliantNoObviousTrap: 0, greatNoFreeCapture: 0, mateToMate: 0,
  greatEp: 1, missMinOpponentLoss: 16, missGivesBackMin: 0.3, missGivesBackMax: 2,
  brilliantMaxLoss: 5, brilliantMaxWp: 90, brilliantNeedsAccept: false,
}
const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const parseUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

function winPct(e) {
  if (!e) return 50
  const M = REVIEW_MODEL
  let cp
  if (e.mate !== undefined) {
    if (!M.mateCp) return e.mate > 0 ? 100 : e.mate < 0 ? 0 : 50
    cp = Math.sign(e.mate || 1) * Math.max(M.clamp, M.mateCp - Math.abs(e.mate) * M.mateStep)
  } else {
    if (e.cp === undefined) return 50
    if (e.cp >= 10000) return 100
    if (e.cp <= -10000) return 0
    cp = Math.max(-M.clamp, Math.min(M.clamp, e.cp))
  }
  return 50 + 50 * (2 / (1 + Math.exp(-M.k * cp)) - 1)
}
function epSlope(rating) {
  const M = REVIEW_MODEL
  const r = rating !== undefined && Number.isFinite(rating) ? rating : 1500
  const t = Math.min(1, Math.max(0, (r - 500) / 1500))
  return 0.00368208 * (M.epSlopeAt500 + t * (M.epSlopeAt2000 - M.epSlopeAt500))
}
function expectedPoints(e, rating) {
  if (!e) return 50
  const cap = REVIEW_MODEL.epCap
  const cp = e.mate !== undefined ? (e.mate > 0 ? cap : e.mate < 0 ? -cap : 0) : Math.max(-cap, Math.min(cap, e.cp ?? 0))
  return 100 / (1 + Math.exp(-epSlope(rating) * cp))
}
const moveAccuracy = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))

function hangingSquares(c, color, gained = 0) {
  const replies = c.moves({ verbose: true }).filter(m => m.captured && m.captured !== 'p')
  const out = new Set()
  for (const sq of new Set(replies.map(m => m.to))) {
    const piece = c.get(sq)
    if (!piece || piece.color !== color) continue
    const value = PIECE_VALUE[piece.type]
    if (value < 3) continue
    const cheapest = Math.min(...replies.filter(m => m.to === sq).map(m => PIECE_VALUE[m.piece] || 100))
    const defended = c.attackers(sq, color).length > 0
    if ((defended ? gained - value + cheapest : gained - value) <= -2) out.add(sq)
  }
  return out
}
function sacrificedSquares(fenBefore, uci) {
  const c = new Chess(fenBefore)
  let move
  try { move = c.move(parseUci(uci)) } catch { return [] }
  if (move.promotion) return []
  const gained = move.captured ? PIECE_VALUE[move.captured] : 0
  const after = hangingSquares(c, move.color, gained)
  if (!after.size) return []
  let before = new Set()
  try {
    const parts = fenBefore.split(' ')
    parts[1] = parts[1] === 'w' ? 'b' : 'w'
    parts[3] = '-'
    before = hangingSquares(new Chess(parts.join(' ')), move.color)
  } catch {
    before = new Set([...after].filter(sq => sq !== move.to))
  }
  return [...after].filter(sq => sq === move.to || !before.has(sq))
}
const forSide = (wpWhite, side) => (side === 'white' ? wpWhite : 100 - wpWhite)
function forSideCp(e, side) {
  const cp = e.mate !== undefined ? Math.sign(e.mate || 1) * (20000 - 100 * Math.abs(e.mate)) : (e.cp ?? 0)
  return side === 'white' ? cp : -cp
}
function sanLine(fen, uci) {
  const c = new Chess(fen); const out = []
  for (const u of uci) { try { out.push(c.move(parseUci(u)).san) } catch { break } }
  return out
}

/**
 * Beoordeelt één zet. before/after: PosEval vanuit wit (zoals schaakroute evalPosition).
 * ctx: { rating, oppLoss (expected-points-verlies van de vorige zet van de tegenstander), prevUci, book }
 */
function classifyMove(fen, uci, before, after, ctx = {}) {
  const M = REVIEW_MODEL
  const c = new Chess(fen)
  const legal = c.moves().length
  const inCheck = c.inCheck()
  const m = c.move(parseUci(uci))
  const side = m.color === 'w' ? 'white' : 'black'
  const rating = ctx.rating
  const wpBefore = winPct(before), wpAfter = winPct(after)
  const loss = Math.max(0, forSide(wpBefore, side) - forSide(wpAfter, side))
  const epLoss = Math.max(0, forSide(expectedPoints(before, rating), side) - forSide(expectedPoints(after, rating), side))
  const isBest = !!before.best && before.best === uci
  const oppLoss = ctx.oppLoss ?? 0
  const moverWpAfter = forSide(wpAfter, side)
  const second = before.cp2 !== undefined || before.mate2 !== undefined ? forSide(winPct({ cp: before.cp2, mate: before.mate2 }), side) : undefined
  const greatGap = () => M.greatEp
    ? forSide(expectedPoints(before, rating), side) - forSide(expectedPoints({ cp: before.cp2, mate: before.mate2 }, rating), side)
    : forSide(wpBefore, side) - (second ?? 0)

  let cls
  if (legal === 1) cls = 'best'
  else if (ctx.book) cls = 'book'
  else {
    const matingSac = isBest && after.mate !== undefined && (side === 'white' ? after.mate > 0 : after.mate < 0)
    const withoutIt = second ?? forSide(wpBefore, side)
    const open = withoutIt < M.brilliantMaxWp || matingSac
    const capped = M.brilliantWinCapCp > 0 && !matingSac && forSideCp(after, side) >= M.brilliantWinCapCp
    const offered = epLoss < M.brilliantMaxLoss && !inCheck && !m.promotion && legal > 2 && moverWpAfter >= 50 && open && !capped ? sacrificedSquares(fen, uci) : []
    const accepted = !!after.best && offered.includes(after.best.slice(2, 4))
    const recapture = !!m.captured && !!ctx.prevUci && ctx.prevUci.slice(2, 4) === m.to
    if (offered.length && (accepted || matingSac || !M.brilliantNeedsAccept)) cls = 'brilliant'
    else if (isBest && (M.greatRecapture || !recapture) && (M.greatInCheck || !inCheck) && second !== undefined && greatGap() >= M.greatGap && oppLoss >= M.greatMinOpponentLoss) cls = 'great'
    else if (isBest || epLoss < M.bestMaxLoss) cls = 'best'
    else if (epLoss >= 5 && oppLoss >= M.missMinOpponentLoss && epLoss >= oppLoss * M.missGivesBackMin && epLoss <= oppLoss * M.missGivesBackMax) cls = 'miss'
    else if (epLoss < 2) cls = 'excellent'
    else if (epLoss < 5) cls = 'good'
    else if (epLoss < 10) cls = 'inaccuracy'
    else if (epLoss < 20 || moverWpAfter >= M.blunderMaxWinAfter) cls = 'mistake'
    else cls = 'blunder'
    if (M.losingCp && !isBest && (cls === 'excellent' || cls === 'good' || cls === 'inaccuracy')) {
      const cpBefore = forSideCp(before, side)
      if (cpBefore <= -M.losingCp && cpBefore - forSideCp(after, side) >= M.losingMistakeCp) cls = 'mistake'
    }
  }
  let missedBrilliant = false
  if (cls !== 'book' && !isBest && epLoss >= 10 && legal > 2 && !inCheck && before.best && forSide(wpBefore, side) >= 50) {
    const mates = before.mate !== undefined && (side === 'white' ? before.mate > 0 : before.mate < 0)
    if ((second ?? forSide(wpBefore, side)) < M.brilliantMaxWp || mates) {
      const offered = sacrificedSquares(fen, before.best)
      const reply = before.pv?.[1]
      missedBrilliant = offered.length > 0 && ((!!reply && offered.includes(reply.slice(2, 4))) || mates || !M.brilliantNeedsAccept)
    }
  }
  const bestLine = before.pv?.length ? sanLine(fen, before.pv.slice(0, 6)) : []
  return {
    san: m.san, uci, side, cls, loss, epLoss,
    accuracy: cls === 'book' ? 100 : moveAccuracy(loss),
    wpBefore, wpAfter, bestUci: before.best, bestSan: bestLine[0], bestLine, missedBrilliant,
  }
}

module.exports = { classifyMove, winPct, expectedPoints, moveAccuracy, sacrificedSquares, REVIEW_MODEL }
