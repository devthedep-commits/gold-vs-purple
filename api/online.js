// POST /api/online — { a, who, … } → de stand van de partij zoals deze speler hem mag zien (zie view() in lib/online.js)
//   join { name } willekeurige tegenstander | make { name, tm } partij met een link | peek { code } wie daagt uit | take { code, name } aannemen
//   get { id } stand | move { id, ply, uci, th } | act { id, x: resign|draw|nodraw|rematch|leave }
// who = geheime sleutel die de browser zelf maakt. Zonder de tabel uit db/online.sql is het antwoord 503.
const crypto = require('crypto')
const db = require('../lib/db').online
const O = require('../lib/online')
const { cors, send, body } = require('../lib/http')
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const code = () => Array.from(crypto.randomBytes(6), b => ABC[b % ABC.length]).join('')
const coin = () => crypto.randomInt(2) ? 'w' : 'b'
module.exports = async (req, res) => {
  if (cors(req, res)) return
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
  let b
  try { b = await body(req) } catch { return send(res, 400, { error: 'bad json' }) }
  const bad = m => send(res, 400, { error: m || 'bad input' })
  if (!b || typeof b !== 'object') return bad()
  const who = b.who, cd = String(b.code || '').toUpperCase(), name = String(b.name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'YOU'
  try {
    if (b.a === 'peek') { if (!/^[A-Z2-9]{6}$/.test(cd)) return bad(); const r = await db.peek(cd); return send(res, 200, r ? { ...r, c: r.c === 'w' ? 'b' : 'w' } : { gone: 1 }) }
    if (typeof who !== 'string' || !/^[0-9a-f]{32}$/.test(who)) return bad()
    if (b.a === 'join') return done(await db.join(who, 'q5', name, O.fresh(name, 5, coin())))
    if (b.a === 'make') {
      const tm = O.TMS.includes(b.tm) ? b.tm : 5
      for (let i = 0; i < 4; i++) { const r = await db.make(who, code(), O.fresh(name, tm, coin())); if (r) return done(r) }
      return send(res, 503, { error: 'busy' })
    }
    if (b.a === 'take') { if (!/^[A-Z2-9]{6}$/.test(cd)) return bad(); const r = await db.take(cd, who, name); return r && !r.vol ? done(r) : send(res, 200, r ? { full: 1 } : { gone: 1 }) }
    if (typeof b.id !== 'string' || !/^[0-9a-f-]{36}$/.test(b.id)) return bad()
    return done(await db.get(b.id, who))
  } catch (e) { console.error('online', b.a, e.message); return send(res, 503, { error: 'offline' }) }

  // eerst wat er vanzelf gebeurt (tijd om, weg), dan de zet of de knop. Was iemand net eerder (v), dan opnieuw met de nieuwe stand
  async function done(r) {
    if (!r) return send(res, 200, { gone: 1 })
    for (let i = 0; i < 6; i++) {
      let s = O.tick(r), nw = null, err = null
      if (!s && b.a === 'move') {
        if (!Number.isInteger(b.ply) || b.ply < 0 || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(b.uci)) return bad()
        const m = O.move(r, who, b.ply, b.uci, Number(b.th) || 0, Number.isInteger(b.en) ? b.en : undefined); s = m.s; err = m.err
      } else if (!s && b.a === 'act') { const m = O.act(r, who, b.x, crypto.randomUUID()); s = m.s; nw = m.nw }
      if (!s) return send(res, 200, { ...O.view(r, who), ...(err ? { err } : {}) })
      const again = (b.a === 'move' || b.a === 'act') && O.tick(r)            // de tik ging voor: daarna alsnog de vraag zelf
      const n = await db.put(r.id, who, r.v, s.res ? 'done' : r.st, s, nw)
      if (n && !again) return send(res, 200, O.view(n, who))
      r = n || await db.get(r.id, who); if (!r) return send(res, 200, { gone: 1 })
    }
    return send(res, 503, { error: 'busy' })
  }
}
