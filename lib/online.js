// Spelregels van een online partij. Alleen rekenen: opslaan gebeurt in api/online.js, dus alles hier is los te testen.
// Een rij: { id, st, v, p1, p2, s, now, a1, a2, aj }. a1/a2 = zo lang geleden (ms) liet speler 1/2 van zich horen.
// s: n = namen, c = kleur van speler 1, tm = minuten, inc = ms erbij per zet, mv = zetten, ck = [wit, zwart] in ms,
//    e = events (zie lib/chaos.js), ch = [1,1] als beide spelers een versie met events hebben
//    go = begonnen, t = begin van deze beurt, res = w|b|d|x (x = telt niet), why, dr = remise aangeboden door, rm = revanche, nx = volgende partij
const { Chess } = require('chess.js')
const C = require('./chaos')
const INTRO = 4000        // aankondiging met de twee namen
const FIRST = 40000       // zo lang mag je doen over je eerste zet; de klok loopt pas daarna
const LAG = 1000          // wat de lijn per zet hooguit mag kosten voordat het van je klok afgaat
const GONE = 60000        // zo lang mag je wegvallen
const MEET = 20000        // gekoppeld, maar de ander komt niet opdagen
const INC = 2000, TMS = [3, 5, 10]
const fresh = (name, tm, c) => ({ n: [name, ''], c, tm, inc: INC, mv: [], ck: [tm * 6e4, tm * 6e4], go: 0, t: 0, res: null, why: null, dr: null, rm: [0, 0], nx: null })
const seat = (r, who) => who === r.p1 ? 0 : who === r.p2 ? 1 : -1
const col = (s, i) => i ? (s.c === 'w' ? 'b' : 'w') : s.c
const side = s => s.mv.length % 2 ? 'b' : 'w', ot = c => c === 'w' ? 'b' : 'w', ix = c => c === 'w' ? 0 : 1
// het bord nu: alle zetten, met na zet p de stelling die een event achterliet
function board(s) { const E = (s.e ? s.e.log : []).filter(e => e.f); let g = new Chess(), i = 0; const ev = p => { for (; i < E.length && E[i].p <= p; i++) g = new Chess(E[i].f) }; s.mv.forEach((u, p) => { ev(p); g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) }); ev(s.mv.length); return g }
// kan deze kleur nog mat geven? Zelfde regel als timeUp() in de game
function canMate(g, c) { let maj = 0, min = 0; for (const row of g.board()) for (const q of row) if (q && q.color === c && q.type !== 'k') q.type === 'n' || q.type === 'b' ? min++ : maj++; return maj > 0 || min >= 2 }
// na een nee mag wie het vroeg pas tien zetten later weer vragen
const nee = (s, me) => !!s.dn && s.dn[0] === me && s.mv.length < s.dn[1]
const stop = (s, res, why) => ({ ...s, res, why, dr: null })

// wat er vanzelf gebeurt: beginnen, tijd om, iemand weg. Geeft de nieuwe s, of null als er niets verandert
function tick(r) {
  const s = r.s, now = r.now; if (r.st !== 'play' || s.res) return null
  const away = c => { const a = (col(s, 0) === c ? r.a1 : r.a2); return a == null ? Infinity : a }
  if (!s.go) {
    // speler 1 stond al te wachten: hij moet na het koppelen nog iets van zich hebben laten horen
    if (r.a1 < 5000 && r.a1 < r.aj && r.a2 != null && r.a2 < 5000) return { ...s, go: 1, t: now + INTRO }
    // via een link mag de maker even weg zijn (hij stuurt de link in een andere app)
    return r.aj > (r.code || r.pool === 'vriend' ? 6e5 : MEET) ? stop(s, 'x', 'noshow') : null
  }
  const c = side(s), el = now - s.t
  if (s.mv.length < 2) return el > FIRST ? stop(s, 'x', 'nomove') : away('w') > GONE || away('b') > GONE ? stop(s, 'x', 'left') : null
  if (s.ck[ix(c)] - (el - LAG) <= 0) return stop({ ...s, ck: s.ck.map((x, i) => i === ix(c) ? 0 : x) }, canMate(board(s), ot(c)) ? ot(c) : 'd', 'time')
  for (const k of [c, ot(c)]) if (away(k) > GONE) return stop(s, ot(k), 'left')
  const b = s.e && s.e.cur; if (b && b.k === 'bomb' && el - LAG > b.t) { const r = C.boom({ ...s, ck: s.ck.map((x, i) => i === ix(c) ? x - Math.max(0, el - LAG) : x) }, board(s), c); return { ...r.s, t: now + r.d } }
  return null
}

// een zet. Geeft { s } of { err }
// en = hoeveel events deze speler gezien heeft (ontbreekt bij een oude versie van de game: dan komen er geen)
function move(r, who, ply, uci, think, en) {
  const s = r.s, i = seat(r, who), me = col(s, i)
  if (s.mv[ply] === uci && ply % 2 === ix(me)) return { s: null }            // dezelfde zet nog eens gestuurd (antwoord kwijt): prima
  if (r.st !== 'play' || s.res || !s.go) return { err: 'over' }
  if (ply !== s.mv.length || side(s) !== me) return { err: 'turn' }
  if (s.e && en !== s.e.log.length) return { err: 'ev' }                     // het bord veranderde net: eerst kijken
  const g = board(s); let m
  try { m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }) } catch { return { err: 'illegal' } }
  if (!m || (m.promotion || '') !== (uci[4] || '')) return { err: 'illegal' }
  const el = Math.max(0, r.now - s.t), ck = s.ck.slice()
  // de lijn kost ook tijd: reken wat de speler zelf mat, maar nooit meer dan LAG minder dan de server zag
  const use = Math.max(0, el - LAG, Math.min(el, Math.max(0, think)))
  if (ply > 1) { ck[ix(me)] = Math.max(1, ck[ix(me)] - use) + s.inc }
  let n = { ...s, mv: [...s.mv, uci], ck, t: r.now }
  if (s.dr && s.dr !== me) n = { ...n, dr: null, dn: [s.dr, n.mv.length + 10] }     // doorspelen is nee zeggen
  if (g.isCheckmate()) n = stop(n, me, 'mate')
  else if (g.isStalemate()) n = stop(n, 'd', 'stale')
  else if (g.isInsufficientMaterial()) n = stop(n, 'd', 'mat')
  else if (g.isThreefoldRepetition()) n = stop(n, 'd', 'rep')
  else if (g.isDrawByFiftyMoves()) n = stop(n, 'd', 'fifty')
  else if (n.mv.length >= 600) n = stop(n, 'd', 'fifty')
  if (Number.isInteger(en)) { const ch = (s.ch || [0, 0]).slice(); ch[i] = 1; n.ch = ch }
  if (!n.res && (n.e || n.ch && n.ch[0] && n.ch[1])) { const a = C.after(n, g, m, me, use); n = a.s; n.t = r.now + a.d; if (a.g !== g && a.g.isInsufficientMaterial()) n = stop(n, 'd', 'mat') }
  return { s: n }
}

// opgeven, remise, revanche, weggaan. Geeft { s, nw } (nw = de nieuwe partij) of { s: null } als er niets verandert
function act(r, who, what, id) {
  const s = r.s, i = seat(r, who), me = col(s, i), op = ot(me)
  if (r.st === 'wait') return what === 'leave' ? { s: stop(s, 'x', 'cancel') } : { s: null }
  if (!s.res) {
    if (what === 'resign' || what === 'leave') return { s: s.go && s.mv.length > 1 ? stop(s, op, 'resign') : stop(s, 'x', 'cancel') }
    if (!s.go || s.mv.length < 2) return { s: null }
    if (what === 'draw') return s.dr === op ? { s: stop(s, 'd', 'agree') } : s.dr === me || nee(s, me) ? { s: null } : { s: { ...s, dr: me } }
    if (what === 'nodraw') return s.dr === op ? { s: { ...s, dr: null, dn: [op, s.mv.length + 10] } } : { s: null }
    return { s: null }
  }
  if (what === 'leave') return s.bye ? { s: null } : { s: { ...s, bye: me } }   // na afloop weg: dan hoeft de ander niet op een revanche te wachten
  if (what !== 'rematch' || s.nx || s.bye || s.rm[i]) return { s: null }
  const rm = s.rm.slice(); rm[i] = 1
  if (!rm[1 - i]) return { s: { ...s, rm } }
  const nw = fresh(s.n[0], s.tm, ot(s.c)); nw.n = s.n.slice()
  return { s: { ...s, rm, nx: id }, nw }
}

// wat deze speler te zien krijgt: nooit de sleutel van de ander
function view(r, who) {
  const s = r.s, i = seat(r, who), me = col(s, i), o = { id: r.id, st: r.st, me, op: s.n[1 - i], tm: s.tm, inc: s.inc }
  if (r.code) o.code = r.code
  if (r.st === 'wait') return o
  const aw = i ? r.a1 : r.a2
  Object.assign(o, { go: s.go, in: s.go ? s.t - r.now : null, mv: s.mv, ck: s.ck, ...(s.e ? { ev: s.e.log, cu: s.e.cur } : {}), aw: aw == null ? 0 : aw })
  if (s.dr) o.dr = s.dr === me ? 'me' : 'op'
  if (nee(s, me)) o.dn = 1
  if (s.res) Object.assign(o, { res: s.res === 'x' ? 'none' : s.res === 'd' ? 'draw' : s.res === me ? 'win' : 'lose', why: s.why, rm: [s.rm[i], s.rm[1 - i]], bye: s.bye && s.bye !== me ? 1 : 0, nx: s.nx })
  return o
}
module.exports = { fresh, seat, col, side, tick, move, act, view, board, TMS, INTRO, FIRST, LAG, GONE, MEET, INC }
