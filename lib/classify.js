// Zetbeoordeling (briljant … blunder), overgenomen uit schaakroute src/lib/review.ts (GPL-3.0-or-later).
// Zelfde REVIEW_MODEL en regels; hier voor één zet tegelijk, live tijdens een potje.
// Het lerende model (move-model.json) is in schaakroute leeg, dus alleen de vaste regels, net als daar.
const { Chess } = require('chess.js')
const { sacInfo, freebie } = require('./sac')

const REVIEW_MODEL = {
  k: 0.00368208, clamp: 1000, mateCp: 0, mateStep: 0,
  epSlopeAt500: 1, epSlopeAt2000: 2, epCap: 1000,
  bestMaxLoss: 0.05,
  greatGap: 10, greatMinOpponentLoss: 0, greatInCheck: 1, greatRecapture: 0,
  greatNoFreeCapture: 0, mateToMate: 0, greatMaxSecond: 67.6, greatMinBest: 40,
  greatEp: 1, missMinOpponentLoss: 20, missMateIn: 2, missGivesBackMin: 0.3, missGivesBackMax: 2,
  brilliantMaxLoss: 5, brilliantMaxWp: 90, brilliantMaxWpBest: 97, brilliantMinWpAfter: 45, brilliantOldGap: 5,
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

const forSide = (wpWhite, side) => (side === 'white' ? wpWhite : 100 - wpWhite)
function sanLine(fen, uci) {
  const c = new Chess(fen); const out = []
  for (const u of uci) { try { out.push(c.move(parseUci(u)).san) } catch { break } }
  return out
}

/* van verlies in winkans naar een woord: precies de regels van graad() in public/index.html, zodat server en spel hetzelfde zeggen */
const telt = (e, side) => { const w = side === 'white' ? 1 : -1; if (e.mate !== undefined) { const m = e.mate * w; return m > 0 ? 10001 - 2 * m : -10000 - 2 * m } return Math.max(-10000, Math.min(10000, (e.cp ?? 0) * w)) }
const kans = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp))))
function graad(b, s) {
  const l = kans(b) - kans(s), d = b - s, n = s < 9000 && b >= 9000 ? Math.ceil((10000 - b) / 2) : 0
  let k = l < 2 ? 0 : l < 7 ? 1 : l < 10 ? 2 : l < 20 ? 3 : 4
  if (b < 9000) k = Math.max(k, d >= 700 ? 4 : d >= 400 ? 3 : d >= 250 ? 2 : d >= 120 ? 1 : 0)
  if (s >= 600) k = Math.min(k, 1)
  else if (s >= 300) k = Math.min(k, d < 400 ? 2 : 3)
  if (n && n < 4) k = Math.max(k, n < 2 || s < 500 ? 3 : 2)
  if (b <= -500) k = Math.min(k, l < 8 ? 1 : 3)
  return ['excellent', 'good', 'inaccuracy', 'mistake', 'blunder'][k]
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

  /* MISSED IT! alleen als je het op het bord kunt zien: de tegenstander gaf een stuk gratis weg of liep in een snel mat */
  const mateIn = before.mate === undefined ? 0 : side === 'white' ? before.mate : -before.mate
  const gift = () => (mateIn > 0 && mateIn <= M.missMateIn) || (!!before.best && freebie(Chess, fen, before.best))
  let cls, offered = []
  if (legal === 1) cls = 'best'
  else {
    const matingSac = isBest && after.mate !== undefined && (side === 'white' ? after.mate > 0 : after.mate < 0)
    const withoutIt = second ?? forSide(wpBefore, side)
    const gap = forSide(wpBefore, side) - withoutIt
    const open = withoutIt < (isBest ? M.brilliantMaxWpBest : M.brilliantMaxWp) || matingSac
    const maybe = !m.promotion && legal > 2 && moverWpAfter >= M.brilliantMinWpAfter && open
    /* een stuk dat al aangevallen stond en dat je laat staan, telt alleen als jouw zet duidelijk de beste is */
    offered = maybe ? sacInfo(Chess, fen, uci).filter(o => !o.old || (isBest && (gap >= M.brilliantOldGap || matingSac))) : []
    const recapture = !!m.captured && !!ctx.prevUci && ctx.prevUci.slice(2, 4) === m.to
    if (offered.length && epLoss < M.brilliantMaxLoss && (!ctx.book || isBest)) cls = 'brilliant'
    else if (ctx.book) cls = 'book'
    else if (isBest && (M.greatRecapture || !recapture) && (M.greatInCheck || !inCheck) && second !== undefined && second < M.greatMaxSecond && forSide(wpBefore, side) >= M.greatMinBest && greatGap() >= M.greatGap && oppLoss >= M.greatMinOpponentLoss) cls = 'great'
    else if (isBest || epLoss < M.bestMaxLoss) cls = 'best'
    else if (epLoss >= 5 && oppLoss >= M.missMinOpponentLoss && epLoss >= oppLoss * M.missGivesBackMin && epLoss <= oppLoss * M.missGivesBackMax && gift()) cls = 'miss'
    else cls = graad(telt(before, side), telt(after, side))
  }
  /* een mat binnen drie zetten die blijft liggen, noemt het spel bij naam */
  const gemist = !isBest && mateIn > 0 && mateIn < 4 && !(after.mate !== undefined && (side === 'white' ? after.mate > 0 : after.mate < 0)) && Math.abs(after.cp ?? 0) < 10000
  let missedBrilliant = false
  if (cls !== 'book' && !isBest && epLoss >= 10 && legal > 2 && !inCheck && before.best && forSide(wpBefore, side) >= 50) {
    const mates = before.mate !== undefined && (side === 'white' ? before.mate > 0 : before.mate < 0)
    if ((second ?? forSide(wpBefore, side)) < M.brilliantMaxWp || mates) {
      missedBrilliant = sacInfo(Chess, fen, before.best).some(o => !o.old)
    }
  }
  const bestLine = before.pv?.length ? sanLine(fen, before.pv.slice(0, 6)) : []
  return {
    san: m.san, uci, side, cls, loss, epLoss,
    accuracy: cls === 'book' ? 100 : moveAccuracy(loss),
    wpBefore, wpAfter, bestUci: before.best, bestSan: bestLine[0], bestLine, mateIn: gemist ? mateIn : 0, missedBrilliant, offer: offered.length > 0,
  }
}

module.exports = { classifyMove, winPct, expectedPoints, moveAccuracy, REVIEW_MODEL }
