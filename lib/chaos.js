// Events van een online partij. De server kiest ze en rekent ze uit; beide spelers krijgen hetzelfde logboek en spelen het af.
// Alles is gelijk voor goud en paars: dezelfde kansen, evenveel beurten. De buit is tijd op je klok, want punten bestaan online niet.
// s.e: n = aantal geweest, nx = vanaf deze zet mag er weer een, u = geweest, cur = wat er nu speelt, log = [{ p: na zoveel zetten, k, … }]
//   f = de stelling na het event (alleen als het bord verandert), x = geraakte velden, c = wie, ms = tijd erbij
const { Chess } = require('chess.js')
const F = 'abcdefgh', VAL = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 }, MAX = 5
const SEC = { crate: 20, coin: 10, bounty: 20, chal: 15, giant: 30, zombie: 5, rage: 10, streak: 15, draw: 10, rush: 5 }
// zo lang staat de klok stil terwijl het te zien is
const DUR = { meteor: 4800, 'meteor!': 4200, swap: 6300, crate: 6700, 'crate!': 3400, coin: 3200, bounty: 3600, chal: 3700, blackout: 4200, 'blackout-': 3900, giant: 6300, 'giant!': 8600, train: 3900, 'train!': 10300, zombie: 5900, 'zombie!': 3400, rage: 8300, 'rage-': 3700, altar: 4500, 'altar!': 5200, streak: 4000, draw: 4600, bomb: 6300, 'bomb!': 4300, rush: 5300, 'rush-': 3100, sudden: 5300 }
const FUSE = 25000, SHOT = 8000
const ot = c => c === 'w' ? 'b' : 'w', ix = c => c === 'w' ? 0 : 1
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]] } return a }
const T = { next: null }   // alleen voor de tests: welk event er nu moet komen

/* ---------- bord ---------- */
const at = (g, s) => g.get(s) || null
const all = () => { const o = []; for (const f of F) for (let r = 1; r < 9; r++) o.push(f + r); return o }
const pcs = (g, c, ty) => all().filter(s => { const p = at(g, s); return p && p.color === c && ty.includes(p.type) })
const empty = g => all().filter(s => !at(g, s))
function turned(g, c) { const f = g.fen().split(' '); f[1] = c; f[3] = '-'; try { return new Chess(f.join(' ')) } catch { return null } }
const reach = (g, c) => { const t = turned(g, c); return new Set(t ? t.moves({ verbose: true }).map(m => m.to) : []) }
/* de stelling met andere stukken: put = { e4: {type,color} of null }. Rokeren mag alleen nog als koning en toren er echt staan */
function edit(g, put) {
  const P = s => s in put ? put[s] : at(g, s), f = g.fen().split(' '), is = (s, c, t) => { const p = P(s); return p && p.color === c && p.type === t }
  let b = ''; for (let r = 8; r > 0; r--) { let n = 0; for (const q of F) { const p = P(q + r); if (!p) { n++; continue } if (n) b += n; n = 0; b += p.color === 'w' ? p.type.toUpperCase() : p.type } if (n) b += n; if (r > 1) b += '/' }
  f[0] = b; f[2] = [...f[2]].filter(k => { const c = k === k.toUpperCase() ? 'w' : 'b', r = c === 'w' ? 1 : 8; return k !== '-' && is('e' + r, c, 'k') && is((k.toLowerCase() === 'k' ? 'h' : 'a') + r, c, 'r') }).join('') || '-'; f[3] = '-'
  try { return new Chess(f.join(' ')) } catch { return null }
}
/* mag dit? niemand ineens schaak, en wie aan zet is moet kunnen zetten */
function fair(t, g) { if (!t || t.inCheck() && !g.inCheck() || !t.moves().length) return false; const o = turned(t, ot(t.turn())); return !!o && !o.inCheck() }
/* een voor een weghalen; wat niet kan blijft staan */
function hit(g, L) { const x = []; let t = g; for (const s of L) { const p = at(t, s); if (!p || p.type === 'k') continue; const u = edit(t, { [s]: null }); if (fair(u, t)) { t = u; x.push(s) } } return { t, x } }
/* wat deze kleur nu in een keer kan winnen */
function gain(g, c) { const t = turned(g, c); let b = 0; if (t) for (const m of t.moves({ verbose: true })) if (m.captured) { t.move(m.san); const back = t.moves({ verbose: true }).some(q => q.to === m.to && q.captured); t.undo(); b = Math.max(b, VAL[m.captured] - (back ? VAL[m.piece] : 0)) } return b }
const lost = (g, c) => Object.entries({ r: 2, b: 2, n: 2 }).filter(([t, n]) => pcs(g, c, t).length < n).map(x => x[0])
const castle = g => { const f = g.fen().split(' ')[2], o = []; for (const k of f) if (k !== '-') { const r = k === k.toUpperCase() ? 1 : 8; o.push('e' + r, (k.toLowerCase() === 'k' ? 'h' : 'a') + r) } return o }
function mid(g) { const w = reach(g, 'w'), b = reach(g, 'b'), e = mix(empty(g).filter(s => 'cdef'.includes(s[0]) && s[1] > 2 && s[1] < 7)); return e.find(s => w.has(s) && b.has(s)) || e.find(s => !w.has(s) && !b.has(s)) || null }
/* van elke kleur een stuk van dezelfde soort */
function pair(g, ty) { const no = castle(g); for (const t of ty) { const w = pcs(g, 'w', t).filter(s => !no.includes(s)), b = pcs(g, 'b', t).filter(s => !no.includes(s)); if (w.length && b.length) return [pick(w), pick(b)] } return null }

/* ---------- beginnen: geeft het logboekregeltje en wat er blijft lopen, of null als het nu niet kan ---------- */
const GO = {
  meteor(g, p) { const a = pair(g, mix(['q', 'r', 'b', 'n', 'p'])); if (!a) return null; const e = mix(empty(g).filter(s => s[1] > 2 && s[1] < 7)).slice(0, 2), sq = mix([...a, ...e]); return { e: { sq }, cur: { sq, end: p + 4 } } },
  swap(g) {
    const P = c => { const L = pcs(g, c, 'nbq'), o = []; L.forEach((a, i) => L.slice(i + 1).forEach(b => { if (at(g, a).type !== at(g, b).type) o.push([a, b]) })); return mix(o) }, W = P('w').slice(0, 7), B = P('b').slice(0, 7), g0 = { w: gain(g, 'w'), b: gain(g, 'b') }
    for (const w of W) for (const b of B) { const u = edit(g, { [w[0]]: at(g, w[1]), [w[1]]: at(g, w[0]), [b[0]]: at(g, b[1]), [b[1]]: at(g, b[0]) }); if (fair(u, g) && gain(u, 'w') <= g0.w + 100 && gain(u, 'b') <= g0.b + 100) return { e: { pr: [w, b], f: u.fen() }, t: u } }
    return null
  },
  crate(g, p) { const sq = mid(g); return sq && { e: { sq }, cur: { sq, h: null, end: p + 12 } } },
  coin(g, p) { const sq = mid(g); return sq && { e: { sq }, cur: { sq, end: p + 10 } } },
  bounty(g, p) { const a = pair(g, mix(['n', 'b', 'r'])) || pair(g, ['q']); return a && { e: { w: a[0], b: a[1] }, cur: { w: a[0], b: a[1], end: p + 6 } } },
  chal(g, p) { const kd = pick(['chk', 'cap']); return { e: { kd }, cur: { kd, ok: [0, 0], end: p + 4 } } },
  blackout: (g, p) => ({ e: {}, cur: { end: p + 6 } }),
  giant: () => ({ e: {}, cur: { hp: 8 } }),
  train(g, p) { let best = []; for (const r of [3, 4, 5, 6]) { const v = { w: 0, b: 0 }; for (const f of F) { const q = at(g, f + r); if (q) v[q.color] += VAL[q.type] } if (v.w && v.b && Math.abs(v.w - v.b) <= 200) best.push(r) } return best.length ? (r => ({ e: { row: r }, cur: { row: r, end: p + 6 } }))(pick(best)) : null },
  zombie(g, p) {
    const n = Math.min(4, 8 - pcs(g, 'w', 'p').length, 8 - pcs(g, 'b', 'p').length); if (n < 1) return null
    const spots = c => (c === 'w' ? [3, 4, 2] : [6, 5, 7]).flatMap(r => mix([...F]).map(f => f + r)), S = { w: spots('w'), b: spots('b') }, z = []; let t = g
    const one = (t, c) => { for (const s of S[c]) { if (at(t, s)) continue; const i = F.indexOf(s[0]), r = +s[1] + (c === 'w' ? 1 : -1); if ([i - 1, i + 1].some(j => { const q = F[j] && at(t, F[j] + r); return q && q.color !== c })) continue; const u = edit(t, { [s]: { type: 'p', color: c } }); if (fair(u, t)) return { s, u } } return null }
    for (let i = 0; i < n; i++) { const a = one(t, 'w'), b = a && one(a.u, 'b'); if (!b) break; t = b.u; z.push([a.s, 'w'], [b.s, 'b']) }
    return z.length ? { e: { z, f: t.fen() }, t, cur: { z, end: p + 12 } } : null
  },
  rage: (g, p) => ({ e: {}, cur: { end: p + 6 } }),
  altar(g, p) { if (!lost(g, 'w').length || !lost(g, 'b').length) return null; const sq = mid(g); return sq && { e: { sq, ty: [lost(g, 'w')[0], lost(g, 'b')[0]] }, cur: { sq, ty: [lost(g, 'w')[0], lost(g, 'b')[0]], h: null, end: p + 12 } } },
  streak: (g, p) => ({ e: {}, cur: { n: [0, 0], end: p + 6 } }),
  draw: (g, p) => ({ e: {}, cur: { end: p + 2 } }),
  bomb: g => pcs(g, 'w', 'p').length > 1 && pcs(g, 'b', 'p').length > 1 ? { e: { t: FUSE }, cur: { t: FUSE } } : null,
  rush(g, p) { const sq = coins(g, [], 4, g.turn()); return sq.length < 3 ? null : { e: { sq }, cur: { sq, n: [0, 0], end: p + 10 } } },
  sudden: () => ({ e: {} })
}
/* munten op lege vakken, om en om waar goud en waar paars kan komen */
function coins(g, have, n, c) { const o = [], R = { w: reach(g, 'w'), b: reach(g, 'b') }, e = mix(empty(g).filter(s => !have.includes(s))); for (; o.length < n && e.length; c = ot(c)) { let i = e.findIndex(s => R[c].has(s)); if (i < 0) i = e.findIndex(s => s[1] > 2 && s[1] < 7); if (i < 0) i = 0; o.push(e.splice(i, 1)[0]) } return o }
const POOL = ['meteor', 'swap', 'crate', 'bounty', 'chal', 'blackout', 'coin', 'giant', 'giant', 'train', 'train', 'zombie', 'zombie', 'rage', 'altar', 'streak', 'draw', 'bomb', 'bomb', 'rush', 'rush']

/* ---------- na een zet ----------
   s = de stand met de zet er al in, g = het bord, m = de zet, c = wie, use = bedenktijd. Geeft { s, d }: d = zo lang wacht de klok */
function after(s, g, m, c, use) {
  const p = s.mv.length, e = { n: 0, nx: 10 + rnd(5), u: [], cur: null, log: [], ...s.e }; e.log = e.log.slice(); let ck = s.ck.slice(), t = g, d = 0, cur = e.cur ? JSON.parse(JSON.stringify(e.cur)) : null
  const k = cur && cur.k, o = ot(c), put = (k2, x = {}) => { e.log.push({ p, k: k2, ...x }); d += DUR[k2] || 0 }, pay = (k2, w, x = {}) => { const ms = SEC[k] * 1000; ck[ix(w)] += ms; put(k2, { c: w, ms, ...x }) }, off = (k2, x) => { if (k2) put(k2, x); cur = null; e.nx = p + 8 + rnd(5) }, done = cur && p >= cur.end
  if (k === 'meteor') { if (done) { const h = hit(t, cur.sq); t = h.t; off('meteor!', { x: h.x, ...(h.x.length ? { f: t.fen() } : {}) }) } }
  else if (k === 'train') { if (done) { const h = hit(t, [...F].map(f => f + cur.row)); t = h.t; off('train!', { x: h.x, ...(h.x.length ? { f: t.fen() } : {}) }) } }
  else if (k === 'crate') {
    if (cur.h && cur.h !== c) { if (m.captured && m.to === cur.sq) { cur.h = c; put('crate+', { h: c, st: 1 }) } else { const w = cur.h; pay('crate!', w, { sq: cur.sq }); off() } }
    else if (m.to === cur.sq) { cur.h = c; put('crate+', { h: c }) } else if (done) off('crate-')
  }
  else if (k === 'coin') { if (m.to === cur.sq) { pay('coin!', c, { sq: m.to }); off() } else if (done) off('coin-') }
  else if (k === 'bounty') {
    if (cur[c] === m.from) cur[c] = m.to
    if (cur[o] && m.captured && m.to === cur[o]) { pay('bounty!', c, { sq: m.to }); cur[o] = null }
    if (!cur.w && !cur.b) off(); else if (done) off('bounty-')
  }
  else if (k === 'chal') { if (!cur.ok[ix(c)] && (cur.kd === 'chk' ? g.inCheck() : !!m.captured)) { cur.ok[ix(c)] = 1; pay('chal!', c, { sq: m.to }) } if (done || cur.ok[0] && cur.ok[1]) off('chal-') }
  else if (k === 'blackout') { if (done) off('blackout-') }
  else if (k === 'giant') { const n = Math.min(cur.hp, m.captured || g.inCheck() ? 2 : 1); cur.hp -= n; if (cur.hp) put('giant+', { c, n, hp: cur.hp, sq: m.to }); else { pay('giant!', c, { n, sq: m.to }); off() } }
  else if (k === 'zombie') {
    const cs = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to, was = cur.z.length
    if (m.captured) { cur.z = cur.z.filter(q => !(q[0] === cs && q[1] === o)); if (cur.z.length < was) pay('zombie+', c, { sq: m.to }) }
    cur.z = cur.z.map(q => q[0] === m.from && q[1] === c ? [m.to, c] : q)
    if (done) { const h = hit(t, cur.z.map(q => q[0])); t = h.t; off('zombie!', { x: h.x, ...(h.x.length ? { f: t.fen() } : {}) }) }
  }
  else if (k === 'rage') { if (m.captured) pay('rage+', c, { sq: m.to }); if (done) off('rage-') }
  else if (k === 'altar') {
    if (cur.h && cur.h !== c) {
      if (m.captured && m.to === cur.sq) { cur.h = c; put('altar+', { h: c, st: 1 }) }
      else { const w = cur.h, r = w === 'w' ? [1, 2] : [8, 7], H = { n: ['b', 'g'], b: ['c', 'f'], r: ['a', 'h'] }; let ok = null
        for (const ty of lost(t, w)) { for (const s1 of [...H[ty].map(f => f + r[0]), ...r.flatMap(q => mix([...F]).map(f => f + q))]) { if (at(t, s1)) continue; const u = edit(t, { [s1]: { type: ty, color: w } }); if (fair(u, t)) { ok = { c: w, ty, to: s1, sq: cur.sq, f: u.fen() }; t = u; break } } if (ok) break }
        off(ok ? 'altar!' : 'altar-', ok || {}) }
    } else if (m.to === cur.sq && lost(t, c).length) { cur.h = c; put('altar+', { h: c }) } else if (done) off('altar-')
  }
  /* na de zet van de ander weet je of jij iets kwijt bent */
  else if (k === 'streak') { const i = ix(o); if (cur.n[i] >= 0) { if (m.captured) { cur.n[i] = -1; put('streak+', { c: o, n: -1 }) } else if (++cur.n[i] > 2) { pay('streak!', o) ; cur.n[i] = -2 } else put('streak+', { c: o, n: cur.n[i] }) } if (done || cur.n[0] < 0 && cur.n[1] < 0) off() }
  else if (k === 'draw') { if (use < SHOT) pay('draw+', c, { sq: m.to }); else put('draw+', { c, ms: 0, sq: m.to }); if (done) off() }
  else if (k === 'bomb') cur.t = Math.max(2000, cur.t - Math.max(1500, use))   // ook een snelle zet kost lont, anders blijft hij de hele partij liggen; en twee tellen om te zetten krijg je altijd
  else if (k === 'rush') {
    if (cur.sq.includes(m.to)) { cur.n[ix(c)]++; cur.sq = cur.sq.filter(q => q !== m.to); pay('rush+', c, { sq: m.to }) }
    if (done) off('rush-', { n: cur.n }); else { const a = coins(t, cur.sq, 4 - cur.sq.length, o); if (a.length) { cur.sq = [...cur.sq, ...a]; put('rush=', { sq: a }) } }
  }
  if (!cur && !d && (T.next || p >= e.nx && e.n < MAX) && !t.inCheck() && Math.min(...ck) > 15000) {
    const L = T.next ? [T.next] : mix([...new Set(POOL)].flatMap(q => POOL.filter(x => x === q)).concat(p > 44 && Math.max(...ck) > 32000 ? ['sudden', 'sudden', 'sudden'] : [])).filter(q => !e.u.includes(q))
    for (const q of new Set(L)) { const r = GO[q](t, p); if (!r) continue; put(q, { ...r.e, ...(r.cur && r.cur.end ? { end: r.cur.end } : {}) }); if (r.t) t = r.t; e.n++; e.u = [...e.u, q]; T.next = null; if (r.cur) cur = { k: q, p, ...r.cur }; else e.nx = p + 8 + rnd(5); if (q === 'sudden') ck = ck.map(x => Math.min(x, 30000)); break }
  }
  e.cur = cur; return { s: { ...s, ck, e }, g: t, d }
}
/* de bom: gaat af bij wie aan zet is als de lont op is, ook midden in een beurt */
function boom(s, g, c) { const p = s.mv.length, e = { ...s.e, cur: null, nx: p + 8 + rnd(5) }; let x = [], f; for (const q of mix(pcs(g, c, 'p'))) { const h = hit(g, [q]); if (h.x.length) { x = h.x; f = h.t.fen(); break } } e.log = [...e.log, { p, k: 'bomb!', c, x, ...(f ? { f } : {}) }]; return { s: { ...s, e }, d: DUR['bomb!'] } }
module.exports = { after, boom, DUR, SEC, FUSE, SHOT, T, edit, fair, GO }
