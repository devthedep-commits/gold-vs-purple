// Supabase via PostgREST-RPC met de publishable key. De tabellen zelf staan dicht (RLS zonder policies);
// alleen deze SECURITY DEFINER-functies mogen erbij (zie db/schema.sql). Zonder SUPABASE_URL werkt alles zonder opslag.
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_KEY
const enabled = !!(URL_ && KEY)
// Vastleggen bij het laden: de Stockfish-WASM overschrijft in Node later de globale fetch
const _fetch = globalThis.fetch.bind(globalThis)
let bad = false // ging de laatste aanroep mis (geen verbinding of tabel ontbreekt)?
async function rpc(fn, args) {
  bad = false
  if (!enabled) { bad = true; return null }
  try {
    const r = await _fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(2500),
    })
    if (!r.ok) { bad = true; console.error('rpc', fn, r.status, await r.text()); return null }
    const t = await r.text(); return t ? JSON.parse(t) : null
  } catch (e) { bad = true; console.error('rpc', fn, e.message); return null }
}
// zelfde aanroep, maar een storing is hier een fout: online moet weten of iets echt is opgeslagen
async function must(fn, args) {
  if (!enabled) throw new Error('no database')
  const r = await _fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(4000),
  })
  const t = await r.text(); if (!r.ok) throw new Error(`rpc ${fn} ${r.status} ${t.slice(0, 200)}`)
  return t ? JSON.parse(t) : null
}
module.exports = {
  enabled,
  getEval: (epd, depth) => rpc('gvp_get_eval', { p_epd: epd, p_depth: depth }),
  putEval: (epd, depth, e) => rpc('gvp_put_eval', { p_epd: epd, p_depth: depth, p_eval: e }),
  startGame: (color, level) => rpc('gvp_start_game', { p_color: color, p_level: level }),
  logMove: (gameId, ply, m) => rpc('gvp_log_move', { p_game: gameId, p_ply: ply, p_move: m }),
  finishGame: (gameId, result, pgn) => rpc('gvp_finish_game', { p_game: gameId, p_result: result, p_pgn: pgn }),
  addScore: (gameId, name, events, timeFrac, clock, bonus) => rpc('gvp_add_score', { p_game: gameId, p_name: name, p_events: events, p_time_frac: timeFrac, p_clock: clock, p_bonus: bonus || 0 }),
  topScores: () => rpc('gvp_top_scores', {}),
  track: (p, fp) => rpc('gvp_track', { p, p_fp: fp }),
  stats: (key, days) => rpc('gvp_stats', { p_key: key, p_days: days }),
  feedbackAdd: (p, fp) => rpc('gvp_feedback_add', { p, p_fp: fp }),
  feedbackList: (key, del) => rpc('gvp_feedback_list', { p_key: key, p_del: del }),
  failed: () => bad,
  dailyTop: (day, who) => rpc('gvp_daily_top', { p_day: day, p_who: who }),
  dailyAdd: (day, who, name, ms) => rpc('gvp_daily_add', { p_day: day, p_who: who, p_name: name, p_ms: ms }),
  online: {
    join: (who, pool, name, s) => must('gvp_on_join', { p_who: who, p_pool: pool, p_name: name, p_s: s }),
    make: (who, code, s) => must('gvp_on_make', { p_who: who, p_code: code, p_s: s }),
    take: (code, who, name) => must('gvp_on_take', { p_code: code, p_who: who, p_name: name }),
    peek: code => must('gvp_on_peek', { p_code: code }),
    get: (id, who) => must('gvp_on_get', { p_id: id, p_who: who }),
    put: (id, who, v, st, s, nw) => must('gvp_on_put', { p_id: id, p_who: who, p_v: v, p_st: st, p_s: s, p_new: nw || null }),
  },
}
