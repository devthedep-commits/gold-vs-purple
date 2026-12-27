// Is dit een echt offer? Rekent de hele slagenwisseling uit in plaats van alleen de eerste klap.
// Zelfde functie staat in public/index.html (sacInfo), voor spelen zonder server. Houd ze gelijk.
const SV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
/* wat de kant aan zet netto wint door op veld sq te slaan (0 = niet slaan is beter); cheapest = met het goedkoopste stuk */
function see(c, sq) {
  const caps = c.moves({ verbose: true }).filter(m => m.to === sq && m.captured)
  if (!caps.length) return 0
  const m = caps.sort((a, b) => (SV[a.piece] || 20) - (SV[b.piece] || 20))[0]
  c.move({ from: m.from, to: m.to, promotion: m.promotion && 'q' })
  const v = SV[m.captured] + (m.promotion ? 8 : 0) - see(c, sq)
  c.undo()
  return Math.max(0, v)
}
/* geeft de velden terug waar je bewust minstens een kwaliteit (2 punten) weggeeft: { sq, net, old } */
function sacInfo(Chess, fen, uci) {
  const c = new Chess(fen), me = c.turn(), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  if (!m || m.promotion) return []
  const got = m.captured ? SV[m.captured] : 0, out = [], caps = c.moves({ verbose: true }).filter(x => x.captured && SV[x.captured] >= 3)
  if (!caps.length) return []
  /* wat hing er al, en wat kon ik zelf al slaan */
  let was = null
  const flip = () => { if (was) return was; const p = fen.split(' '); p[1] = me === 'w' ? 'b' : 'w'; p[3] = '-'; try { was = new Chess(p.join(' ')); if (!was.moves) was = null } catch { was = null } return was }
  for (const sq of new Set(caps.map(x => x.to))) {
    const net = see(c, sq) - got
    if (net < 2) continue
    /* slaat hij, kan ik dan gewoon iets terugpakken wat ik al kon pakken? Dan is het een ruil, geen offer */
    const hit = caps.filter(x => x.to === sq).sort((a, b) => (SV[a.piece] || 20) - (SV[b.piece] || 20))[0]
    const b0 = new Chess(fen), had = new Set(b0.moves({ verbose: true }).filter(x => x.captured && x.from !== m.from).map(x => x.from + x.to))
    c.move({ from: hit.from, to: hit.to, promotion: hit.promotion && 'q' })
    let back = 0
    for (const s2 of new Set(c.moves({ verbose: true }).filter(x => x.captured && x.to !== sq && had.has(x.from + x.to)).map(x => x.to))) back = Math.max(back, see(c, s2))
    c.undo()
    if (net - back < 2) continue
    const f = sq === m.to ? null : flip(), old = f ? see(f, sq) >= 2 : false
    out.push({ sq, net: net - back, old })
  }
  return out
}
/* ligt er iets voor het oprapen: wint deze zet meteen minstens een heel stuk, ook als er wordt teruggeslagen? */
function freebie(Chess, fen, uci) {
  const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return !!m && !!m.captured && SV[m.captured] + (m.promotion ? 8 : 0) - see(c, m.to) >= 3
}
module.exports = { sacInfo, see, freebie }
